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
exports.EmailChangeService = void 0;
const node_crypto_1 = require("node:crypto");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const class_validator_1 = require("class-validator");
const mongoose_2 = require("mongoose");
const schemas_1 = require("../wealth/schemas");
const admin_notify_service_1 = require("./admin-notify.service");
const email_change_1 = require("./email-change");
const mail_service_1 = require("./mail.service");
const password_reset_1 = require("./password-reset");
let EmailChangeService = class EmailChangeService {
    config;
    mail;
    alerts;
    connection;
    accounts;
    changes;
    audits;
    constructor(config, mail, alerts, connection, accounts, changes, audits) {
        this.config = config;
        this.mail = mail;
        this.alerts = alerts;
        this.connection = connection;
        this.accounts = accounts;
        this.changes = changes;
        this.audits = audits;
    }
    async request(accountId, nextEmail, ip) {
        if (!this.mail.isConfigured()) {
            throw new common_1.ServiceUnavailableException(email_change_1.EMAIL_CHANGE_UNAVAILABLE);
        }
        const account = await this.accounts.findOne({ accountId });
        if (!account)
            throw new common_1.BadRequestException('Account not found.');
        const pendingEmail = nextEmail.trim().toLowerCase();
        if (!(0, class_validator_1.isEmail)(pendingEmail)) {
            throw new common_1.BadRequestException('Enter a valid email address.');
        }
        if (pendingEmail === account.email) {
            return {
                pendingEmail: '',
                expiresInMinutes: 0,
            };
        }
        await this.assertAvailable(accountId, pendingEmail);
        const ttlMs = (0, password_reset_1.resetTtlMs)(this.config.get('EMAIL_CHANGE_TTL_MINUTES') ??
            this.config.get('PASSWORD_RESET_TTL_MINUTES'));
        const minutes = Math.round(ttlMs / 60_000);
        const token = (0, password_reset_1.newResetToken)();
        const tokenHash = (0, password_reset_1.hashResetToken)(token);
        const expiresAt = new Date(Date.now() + ttlMs);
        const previousPending = account.pendingEmail ?? '';
        await this.changes.create({
            tokenHash,
            accountId,
            email: pendingEmail,
            expiresAt,
            usedAt: null,
            requestIp: ip,
        });
        account.pendingEmail = pendingEmail;
        await account.save();
        const base = (0, password_reset_1.resetLinkBase)(this.config.get('APP_URL'), this.config.get('CORS_ORIGIN'));
        const message = (0, email_change_1.emailChangeMessage)({
            link: (0, email_change_1.emailChangeLink)(base, token),
            minutes,
            pendingEmail,
        });
        try {
            await this.mail.send({ to: pendingEmail, ...message });
        }
        catch (error) {
            await this.changes.deleteOne({ tokenHash });
            account.pendingEmail = previousPending;
            await account.save();
            console.error(`Email change message failed: ${error instanceof Error ? error.message : 'send error'}`);
            throw new common_1.BadGatewayException(email_change_1.EMAIL_CHANGE_SEND_FAILED);
        }
        await this.changes.updateMany({ accountId, usedAt: null, tokenHash: { $ne: tokenHash } }, { $set: { usedAt: new Date() } });
        await this.audits.create({
            actorId: accountId,
            action: 'EMAIL_CHANGE_REQUESTED',
            entityType: 'CLIENT',
            entityId: accountId,
            previousValue: { email: account.email },
            newValue: { pendingEmail, expiresAt },
            ipAddress: ip,
            timestamp: new Date(),
            description: 'Requested an email change. The login email is unchanged until the link is confirmed.',
        });
        await this.alerts.notify({
            key: `email-request-${accountId}-${Date.now()}-${(0, node_crypto_1.randomBytes)(3).toString('hex')}`,
            title: 'Email change requested',
            body: `Client ${accountId} asked to change their login email. It stays the same until they confirm the link.`,
            href: '/admin/clients',
        });
        return { pendingEmail, expiresInMinutes: minutes };
    }
    async validate(token) {
        const change = await this.liveToken(token);
        return { valid: true, expiresAt: change.expiresAt };
    }
    async confirm(token, ip) {
        const change = await this.liveToken(token);
        await this.assertAvailable(change.accountId, change.email);
        const session = await this.connection.startSession();
        try {
            session.startTransaction();
            const spent = await this.changes.findOneAndUpdate({
                _id: change._id,
                usedAt: null,
                expiresAt: { $gt: new Date() },
            }, { $set: { usedAt: new Date() } }, { session, returnDocument: 'after' });
            if (!spent)
                throw new common_1.GoneException(email_change_1.EMAIL_CHANGE_SPENT);
            const account = await this.accounts
                .findOne({ accountId: change.accountId })
                .session(session);
            if (!account)
                throw new common_1.BadRequestException('Account not found.');
            const previous = account.email;
            account.email = change.email;
            account.pendingEmail = '';
            await account.save({ session });
            await this.audits.create([
                {
                    actorId: change.accountId,
                    action: 'EMAIL_CHANGED',
                    entityType: 'CLIENT',
                    entityId: change.accountId,
                    previousValue: { email: previous },
                    newValue: { email: change.email },
                    ipAddress: ip,
                    timestamp: new Date(),
                    description: 'Confirmed a new login email.',
                },
            ], { session });
            await session.commitTransaction();
        }
        catch (error) {
            await session.abortTransaction().catch(() => undefined);
            throw error;
        }
        finally {
            await session.endSession();
        }
        await this.alerts.notify({
            key: `email-confirmed-${change.accountId}-${Date.now()}`,
            title: 'Login email changed',
            body: `Client ${change.accountId} confirmed a new login email.`,
            href: '/admin/clients',
        });
        return { status: 'Updated', email: change.email };
    }
    async liveToken(token) {
        if (!(0, password_reset_1.isResetTokenShape)(token)) {
            throw new common_1.BadRequestException(email_change_1.EMAIL_CHANGE_INVALID);
        }
        const change = await this.changes
            .findOne({ tokenHash: (0, password_reset_1.hashResetToken)(token) })
            .lean();
        if (!change)
            throw new common_1.BadRequestException(email_change_1.EMAIL_CHANGE_INVALID);
        if (change.usedAt || change.expiresAt.getTime() <= Date.now()) {
            throw new common_1.GoneException(email_change_1.EMAIL_CHANGE_SPENT);
        }
        return change;
    }
    async assertAvailable(accountId, email) {
        const taken = await this.accounts
            .findOne({
            accountId: { $ne: accountId },
            $or: [{ email }, { pendingEmail: email }],
        })
            .select('accountId')
            .lean();
        if (taken)
            throw new common_1.BadRequestException(email_change_1.EMAIL_CHANGE_TAKEN);
    }
};
exports.EmailChangeService = EmailChangeService;
exports.EmailChangeService = EmailChangeService = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, mongoose_1.InjectConnection)()),
    __param(4, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(5, (0, mongoose_1.InjectModel)(schemas_1.EmailChange.name)),
    __param(6, (0, mongoose_1.InjectModel)(schemas_1.AuditLog.name)),
    __metadata("design:paramtypes", [config_1.ConfigService,
        mail_service_1.MailService,
        admin_notify_service_1.AdminNotifyService,
        mongoose_2.Connection,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model])
], EmailChangeService);
//# sourceMappingURL=email-change.service.js.map