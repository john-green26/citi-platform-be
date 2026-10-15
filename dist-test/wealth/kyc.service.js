"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.KycService = void 0;
const node_crypto_1 = require("node:crypto");
const node_fs_1 = require("node:fs");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const admin_notify_service_1 = require("../auth/admin-notify.service");
const roles_1 = require("../auth/roles");
const kyc_files_1 = require("./kyc-files");
const schemas_1 = require("./schemas");
let KycService = class KycService {
    config;
    accounts;
    documents;
    notifications;
    audits;
    alerts;
    constructor(config, accounts, documents, notifications, audits, alerts) {
        this.config = config;
        this.accounts = accounts;
        this.documents = documents;
        this.notifications = notifications;
        this.audits = audits;
        this.alerts = alerts;
    }
    maxBytes() {
        return (0, kyc_files_1.kycMaxBytes)(this.config.get('KYC_MAX_FILE_MB'));
    }
    storageDir() {
        return (0, kyc_files_1.kycStorageDir)(this.config.get('KYC_STORAGE_DIR'));
    }
    async overview(accountId, options = {}) {
        const account = await this.accounts
            .findOne(options.clientOnly
            ? { accountId, role: { $ne: 'ADMIN' } }
            : { accountId })
            .lean();
        if (!account) {
            throw new common_1.NotFoundException(options.clientOnly ? 'Client not found' : 'Account not found');
        }
        const rows = await this.documents
            .find({ accountId })
            .sort({ createdAt: -1 })
            .lean();
        const lastSubmitted = rows.reduce((latest, row) => {
            const created = createdAt(row);
            return created && (!latest || created > latest) ? created : latest;
        }, null);
        return {
            status: account.kycStatus ?? 'NOT_SUBMITTED',
            decidedAt: account.kycDecidedAt?.toISOString() ?? '',
            reason: account.kycReason ?? '',
            submittedAt: account.kycSubmittedAt?.toISOString() ??
                lastSubmitted?.toISOString() ??
                '',
            documentCount: rows.length,
            pendingCount: rows.filter((row) => row.status === 'PENDING').length,
            requirements: (0, kyc_files_1.requirementState)(rows),
            accepted: ['application/pdf', 'image/jpeg', 'image/png'],
            maxBytes: this.maxBytes(),
            documents: rows.map((row) => this.present(row)),
        };
    }
    async upload(accountId, kind, file, ip) {
        if (!file?.buffer || !file.size) {
            throw new common_1.UnprocessableEntityException('Attach a file in the "file" field.');
        }
        if (file.size > this.maxBytes()) {
            throw new common_1.UnprocessableEntityException(`That file is too large. The limit is ${Math.floor(this.maxBytes() / (1024 * 1024))} MB.`);
        }
        const detected = (0, kyc_files_1.sniffKycFile)(file.buffer);
        if (!detected)
            throw new common_1.UnprocessableEntityException(kyc_files_1.KYC_FILE_REFUSED);
        const account = await this.accounts.findOne({ accountId }).lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        const documentId = `kyc-${(0, node_crypto_1.randomBytes)(8).toString('hex')}`;
        const storedName = `${documentId}.${detected.extension}`;
        const directory = this.storageDir();
        await (0, promises_1.mkdir)(directory, { recursive: true });
        await (0, promises_1.writeFile)((0, node_path_1.join)(directory, storedName), file.buffer, { flag: 'wx' });
        let created;
        try {
            created = (await this.documents.create({
                documentId,
                accountId,
                kind,
                originalName: (0, kyc_files_1.safeOriginalName)(file.originalname, storedName),
                mimeType: detected.mimeType,
                size: file.size,
                sha256: (0, kyc_files_1.fileDigest)(file.buffer),
                storedName,
                status: 'PENDING',
            })).toObject();
        }
        catch (error) {
            await (0, promises_1.unlink)((0, node_path_1.join)(directory, storedName)).catch(() => undefined);
            throw error;
        }
        const now = new Date();
        await this.accounts.updateOne({ accountId }, {
            $set: {
                kycStatus: 'PENDING',
                kycSubmittedAt: now,
                kycDecidedBy: '',
                kycReason: '',
            },
            $unset: { kycDecidedAt: 1 },
        });
        await this.audits.create({
            actorId: accountId,
            action: 'KYC_UPLOADED',
            entityType: 'KYC',
            entityId: documentId,
            previousValue: { kycStatus: account.kycStatus ?? 'NOT_SUBMITTED' },
            newValue: {
                kycStatus: 'PENDING',
                kind,
                mimeType: detected.mimeType,
                size: file.size,
                sha256: created.sha256,
            },
            ipAddress: ip,
            timestamp: now,
            description: `Uploaded ${kyc_files_1.KYC_KIND_LABELS[kind] ?? kind} for verification`,
        });
        await this.alerts.notify({
            key: `kyc-submitted-${documentId}`,
            title: 'Identity documents submitted',
            body: `Client ${accountId} submitted ${kyc_files_1.KYC_KIND_LABELS[kind] ?? kind} for verification.`,
            href: `/admin/clients/${accountId}`,
        });
        return {
            status: 'Submitted',
            reference: documentId,
            document: this.present(created),
            kyc: await this.overview(accountId),
        };
    }
    async download(actor, documentId) {
        const filter = (0, roles_1.roleOf)(actor) === 'ADMIN'
            ? { documentId }
            : { documentId, accountId: actor.accountId };
        const row = await this.documents.findOne(filter).lean();
        if (!row)
            throw new common_1.NotFoundException('Document not found');
        const path = (0, node_path_1.join)(this.storageDir(), row.storedName);
        const info = await (0, promises_1.stat)(path).catch(() => null);
        if (!info?.isFile()) {
            throw new common_1.NotFoundException('The stored file is missing.');
        }
        return new common_1.StreamableFile((0, node_fs_1.createReadStream)(path), {
            type: row.mimeType,
            disposition: `attachment; filename="${row.originalName.replace(/"/g, '')}"`,
            length: info.size,
        });
    }
    async decide(actorId, accountId, decision, reason, ip) {
        const account = await this.accounts
            .findOne({ accountId, role: { $ne: 'ADMIN' } })
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Client not found');
        const note = reason?.trim() ?? '';
        if (decision === 'REJECTED' && !note) {
            throw new common_1.UnprocessableEntityException('Give a reason so the client knows what to resubmit.');
        }
        const pending = await this.documents
            .countDocuments({ accountId, status: 'PENDING' })
            .exec();
        const total = await this.documents.countDocuments({ accountId }).exec();
        if (total === 0) {
            throw new common_1.UnprocessableEntityException('This client has not uploaded any verification documents.');
        }
        if (pending === 0 && account.kycStatus === decision) {
            throw new common_1.UnprocessableEntityException(`Verification is already ${decision.toLowerCase()} for this client.`);
        }
        const now = new Date();
        await this.documents.updateMany({ accountId, status: 'PENDING' }, {
            $set: {
                status: decision,
                reason: note,
                decidedBy: actorId,
                decidedAt: now,
            },
        });
        await this.accounts.updateOne({ accountId }, {
            $set: {
                kycStatus: decision,
                kycDecidedAt: now,
                kycDecidedBy: actorId,
                kycReason: note,
            },
        });
        await this.audits.create({
            actorId,
            action: 'KYC_DECISION',
            entityType: 'CLIENT',
            entityId: accountId,
            previousValue: { kycStatus: account.kycStatus ?? 'NOT_SUBMITTED' },
            newValue: { kycStatus: decision, reason: note, documents: pending },
            ipAddress: ip,
            timestamp: now,
            description: decision === 'APPROVED'
                ? `Approved identity verification for client ${accountId}`
                : `Rejected identity verification for client ${accountId}`,
        });
        await this.notifications.updateOne({ accountId, key: `kyc-${now.getTime()}` }, {
            $setOnInsert: {
                accountId,
                key: `kyc-${now.getTime()}`,
                title: decision === 'APPROVED'
                    ? 'Identity verification approved'
                    : 'Identity verification needs attention',
                body: decision === 'APPROVED'
                    ? 'Your identity documents have been verified.'
                    : `Your submission was not accepted: ${note}`,
                read: false,
                href: '/kyc',
            },
        }, { upsert: true });
        return {
            status: decision === 'APPROVED' ? 'Approved' : 'Rejected',
            reference: accountId,
            kyc: await this.overview(accountId),
        };
    }
    present(row) {
        return {
            documentId: row.documentId,
            kind: row.kind,
            kindLabel: kyc_files_1.KYC_KIND_LABELS[row.kind] ?? row.kind,
            fileName: row.originalName,
            mimeType: row.mimeType,
            size: row.size,
            sha256: row.sha256,
            status: row.status,
            reason: row.reason ?? '',
            uploadedAt: createdAt(row)?.toISOString() ?? '',
            decidedAt: row.decidedAt?.toISOString() ?? '',
            href: `/api/kyc/documents/${row.documentId}/file`,
        };
    }
};
exports.KycService = KycService;
exports.KycService = KycService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(2, (0, mongoose_1.InjectModel)(schemas_1.KycDocument.name)),
    __param(3, (0, mongoose_1.InjectModel)(schemas_1.Notification.name)),
    __param(4, (0, mongoose_1.InjectModel)(schemas_1.AuditLog.name)),
    __metadata("design:paramtypes", [config_1.ConfigService,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        admin_notify_service_1.AdminNotifyService])
], KycService);
function createdAt(row) {
    const value = row.createdAt;
    return value instanceof Date ? value : null;
}
//# sourceMappingURL=kyc.service.js.map