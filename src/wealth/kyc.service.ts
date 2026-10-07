import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  Injectable,
  NotFoundException,
  StreamableFile,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AdminNotifyService } from '../auth/admin-notify.service';
import { roleOf } from '../auth/roles';
import {
  fileDigest,
  KYC_FILE_REFUSED,
  KYC_KIND_LABELS,
  kycMaxBytes,
  kycStorageDir,
  requirementState,
  safeOriginalName,
  sniffKycFile,
} from './kyc-files';
import {
  Account,
  AuditLog,
  KycDecision,
  KycDocument,
  KycKind,
  Notification,
} from './schemas';

export type UploadedFile = {
  originalname?: string;
  mimetype?: string;
  size?: number;
  buffer?: Buffer;
};

@Injectable()
export class KycService {
  constructor(
    private readonly config: ConfigService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(KycDocument.name)
    private readonly documents: Model<KycDocument>,
    @InjectModel(Notification.name)
    private readonly notifications: Model<Notification>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
    private readonly alerts: AdminNotifyService,
  ) {}

  maxBytes(): number {
    return kycMaxBytes(this.config.get<string>('KYC_MAX_FILE_MB'));
  }

  storageDir(): string {
    return kycStorageDir(this.config.get<string>('KYC_STORAGE_DIR'));
  }

  /** The client's own verification state, or any client's for an administrator. */
  async overview(accountId: string, options: { clientOnly?: boolean } = {}) {
    const account = await this.accounts
      .findOne(
        options.clientOnly
          ? { accountId, role: { $ne: 'ADMIN' } }
          : { accountId },
      )
      .lean();
    if (!account) {
      throw new NotFoundException(
        options.clientOnly ? 'Client not found' : 'Account not found',
      );
    }
    const rows = await this.documents
      .find({ accountId })
      .sort({ createdAt: -1 })
      .lean();
    const lastSubmitted = rows.reduce<Date | null>((latest, row) => {
      const created = createdAt(row);
      return created && (!latest || created > latest) ? created : latest;
    }, null);
    return {
      status: account.kycStatus ?? 'NOT_SUBMITTED',
      decidedAt: account.kycDecidedAt?.toISOString() ?? '',
      reason: account.kycReason ?? '',
      submittedAt:
        account.kycSubmittedAt?.toISOString() ??
        lastSubmitted?.toISOString() ??
        '',
      documentCount: rows.length,
      pendingCount: rows.filter((row) => row.status === 'PENDING').length,
      requirements: requirementState(rows),
      accepted: ['application/pdf', 'image/jpeg', 'image/png'],
      maxBytes: this.maxBytes(),
      documents: rows.map((row) => this.present(row)),
    };
  }

  /** Stores one identity file on disk and records it as PENDING. */
  async upload(
    accountId: string,
    kind: KycKind,
    file: UploadedFile | undefined,
    ip: string,
  ) {
    if (!file?.buffer || !file.size) {
      throw new UnprocessableEntityException(
        'Attach a file in the "file" field.',
      );
    }
    if (file.size > this.maxBytes()) {
      throw new UnprocessableEntityException(
        `That file is too large. The limit is ${Math.floor(this.maxBytes() / (1024 * 1024))} MB.`,
      );
    }
    const detected = sniffKycFile(file.buffer);
    if (!detected) throw new UnprocessableEntityException(KYC_FILE_REFUSED);
    const account = await this.accounts.findOne({ accountId }).lean();
    if (!account) throw new NotFoundException('Account not found');

    const documentId = `kyc-${randomBytes(8).toString('hex')}`;
    const storedName = `${documentId}.${detected.extension}`;
    const directory = this.storageDir();
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, storedName), file.buffer, { flag: 'wx' });
    let created: KycDocument;
    try {
      created = (
        await this.documents.create({
          documentId,
          accountId,
          kind,
          originalName: safeOriginalName(file.originalname, storedName),
          mimeType: detected.mimeType,
          size: file.size,
          sha256: fileDigest(file.buffer),
          storedName,
          status: 'PENDING',
        })
      ).toObject();
    } catch (error) {
      await unlink(join(directory, storedName)).catch(() => undefined);
      throw error;
    }
    const now = new Date();
    await this.accounts.updateOne(
      { accountId },
      {
        $set: {
          kycStatus: 'PENDING',
          kycSubmittedAt: now,
          kycDecidedBy: '',
          kycReason: '',
        },
        $unset: { kycDecidedAt: 1 },
      },
    );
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
      description: `Uploaded ${KYC_KIND_LABELS[kind] ?? kind} for verification`,
    });
    await this.alerts.notify({
      key: `kyc-submitted-${documentId}`,
      title: 'Identity documents submitted',
      body: `Client ${accountId} submitted ${KYC_KIND_LABELS[kind] ?? kind} for verification.`,
      href: `/admin/clients/${accountId}`,
    });
    return {
      status: 'Submitted',
      reference: documentId,
      document: this.present(created),
      kyc: await this.overview(accountId),
    };
  }

  /** Streams a stored file to its owner, or to an administrator. */
  async download(actor: Account, documentId: string): Promise<StreamableFile> {
    const filter =
      roleOf(actor) === 'ADMIN'
        ? { documentId }
        : { documentId, accountId: actor.accountId };
    const row = await this.documents.findOne(filter).lean();
    if (!row) throw new NotFoundException('Document not found');
    const path = join(this.storageDir(), row.storedName);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) {
      throw new NotFoundException('The stored file is missing.');
    }
    return new StreamableFile(createReadStream(path), {
      type: row.mimeType,
      disposition: `attachment; filename="${row.originalName.replace(/"/g, '')}"`,
      length: info.size,
    });
  }

  /**
   * Records an administrator's decision on every pending document and on the
   * account. A rejection needs a reason the client will see.
   */
  async decide(
    actorId: string,
    accountId: string,
    decision: KycDecision,
    reason: string | undefined,
    ip: string,
  ) {
    const account = await this.accounts
      .findOne({ accountId, role: { $ne: 'ADMIN' } })
      .lean();
    if (!account) throw new NotFoundException('Client not found');
    const note = reason?.trim() ?? '';
    if (decision === 'REJECTED' && !note) {
      throw new UnprocessableEntityException(
        'Give a reason so the client knows what to resubmit.',
      );
    }
    const pending = await this.documents
      .countDocuments({ accountId, status: 'PENDING' })
      .exec();
    const total = await this.documents.countDocuments({ accountId }).exec();
    if (total === 0) {
      throw new UnprocessableEntityException(
        'This client has not uploaded any verification documents.',
      );
    }
    if (pending === 0 && account.kycStatus === decision) {
      throw new UnprocessableEntityException(
        `Verification is already ${decision.toLowerCase()} for this client.`,
      );
    }
    const now = new Date();
    await this.documents.updateMany(
      { accountId, status: 'PENDING' },
      {
        $set: {
          status: decision,
          reason: note,
          decidedBy: actorId,
          decidedAt: now,
        },
      },
    );
    await this.accounts.updateOne(
      { accountId },
      {
        $set: {
          kycStatus: decision,
          kycDecidedAt: now,
          kycDecidedBy: actorId,
          kycReason: note,
        },
      },
    );
    await this.audits.create({
      actorId,
      action: 'KYC_DECISION',
      entityType: 'CLIENT',
      entityId: accountId,
      previousValue: { kycStatus: account.kycStatus ?? 'NOT_SUBMITTED' },
      newValue: { kycStatus: decision, reason: note, documents: pending },
      ipAddress: ip,
      timestamp: now,
      description:
        decision === 'APPROVED'
          ? `Approved identity verification for client ${accountId}`
          : `Rejected identity verification for client ${accountId}`,
    });
    await this.notifications.updateOne(
      { accountId, key: `kyc-${now.getTime()}` },
      {
        $setOnInsert: {
          accountId,
          key: `kyc-${now.getTime()}`,
          title:
            decision === 'APPROVED'
              ? 'Identity verification approved'
              : 'Identity verification needs attention',
          body:
            decision === 'APPROVED'
              ? 'Your identity documents have been verified.'
              : `Your submission was not accepted: ${note}`,
          read: false,
          href: '/kyc',
        },
      },
      { upsert: true },
    );
    return {
      status: decision === 'APPROVED' ? 'Approved' : 'Rejected',
      reference: accountId,
      kyc: await this.overview(accountId),
    };
  }

  private present(row: KycDocument) {
    return {
      documentId: row.documentId,
      kind: row.kind,
      kindLabel: KYC_KIND_LABELS[row.kind] ?? row.kind,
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
}

function createdAt(row: KycDocument): Date | null {
  const value = (row as KycDocument & { createdAt?: Date }).createdAt;
  return value instanceof Date ? value : null;
}
