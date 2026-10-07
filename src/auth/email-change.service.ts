import { randomBytes } from 'node:crypto';
import {
  BadGatewayException,
  BadRequestException,
  GoneException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { isEmail } from 'class-validator';
import { Connection, Model } from 'mongoose';
import { Account, AuditLog, EmailChange } from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import {
  EMAIL_CHANGE_INVALID,
  EMAIL_CHANGE_SEND_FAILED,
  EMAIL_CHANGE_SPENT,
  EMAIL_CHANGE_TAKEN,
  EMAIL_CHANGE_UNAVAILABLE,
  emailChangeLink,
  emailChangeMessage,
} from './email-change';
import { MailService } from './mail.service';
import {
  hashResetToken,
  isResetTokenShape,
  newResetToken,
  resetLinkBase,
  resetTtlMs,
} from './password-reset';

@Injectable()
export class EmailChangeService {
  constructor(
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly alerts: AdminNotifyService,
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(EmailChange.name)
    private readonly changes: Model<EmailChange>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
  ) {}

  /**
   * Stores a pending address and emails a single-use link.
   * The login email is left as it is. Without mail, nothing is stored.
   */
  async request(
    accountId: string,
    nextEmail: string,
    ip: string,
  ): Promise<{ pendingEmail: string; expiresInMinutes: number }> {
    if (!this.mail.isConfigured()) {
      throw new ServiceUnavailableException(EMAIL_CHANGE_UNAVAILABLE);
    }
    const account = await this.accounts.findOne({ accountId });
    if (!account) throw new BadRequestException('Account not found.');
    const pendingEmail = nextEmail.trim().toLowerCase();
    if (!isEmail(pendingEmail)) {
      throw new BadRequestException('Enter a valid email address.');
    }
    if (pendingEmail === account.email) {
      return {
        pendingEmail: '',
        expiresInMinutes: 0,
      };
    }
    await this.assertAvailable(accountId, pendingEmail);
    const ttlMs = resetTtlMs(
      this.config.get<string>('EMAIL_CHANGE_TTL_MINUTES') ??
        this.config.get<string>('PASSWORD_RESET_TTL_MINUTES'),
    );
    const minutes = Math.round(ttlMs / 60_000);
    const token = newResetToken();
    const tokenHash = hashResetToken(token);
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
    const base = resetLinkBase(
      this.config.get<string>('APP_URL'),
      this.config.get<string>('CORS_ORIGIN'),
    );
    const message = emailChangeMessage({
      link: emailChangeLink(base, token),
      minutes,
      pendingEmail,
    });
    try {
      await this.mail.send({ to: pendingEmail, ...message });
    } catch (error) {
      await this.changes.deleteOne({ tokenHash });
      account.pendingEmail = previousPending;
      await account.save();
      console.error(
        `Email change message failed: ${error instanceof Error ? error.message : 'send error'}`,
      );
      throw new BadGatewayException(EMAIL_CHANGE_SEND_FAILED);
    }
    await this.changes.updateMany(
      { accountId, usedAt: null, tokenHash: { $ne: tokenHash } },
      { $set: { usedAt: new Date() } },
    );
    await this.audits.create({
      actorId: accountId,
      action: 'EMAIL_CHANGE_REQUESTED',
      entityType: 'CLIENT',
      entityId: accountId,
      previousValue: { email: account.email },
      newValue: { pendingEmail, expiresAt },
      ipAddress: ip,
      timestamp: new Date(),
      description:
        'Requested an email change. The login email is unchanged until the link is confirmed.',
    });
    await this.alerts.notify({
      key: `email-request-${accountId}-${Date.now()}-${randomBytes(3).toString('hex')}`,
      title: 'Email change requested',
      body: `Client ${accountId} asked to change their login email. It stays the same until they confirm the link.`,
      href: '/admin/clients',
    });
    return { pendingEmail, expiresInMinutes: minutes };
  }

  async validate(token: string): Promise<{
    valid: true;
    expiresAt: Date;
  }> {
    const change = await this.liveToken(token);
    return { valid: true, expiresAt: change.expiresAt };
  }

  /** Spends the token and only then replaces the login email. */
  async confirm(
    token: string,
    ip: string,
  ): Promise<{ status: 'Updated'; email: string }> {
    const change = await this.liveToken(token);
    await this.assertAvailable(change.accountId, change.email);
    const session = await this.connection.startSession();
    try {
      session.startTransaction();
      const spent = await this.changes.findOneAndUpdate(
        {
          _id: change._id,
          usedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { $set: { usedAt: new Date() } },
        { session, returnDocument: 'after' },
      );
      if (!spent) throw new GoneException(EMAIL_CHANGE_SPENT);
      const account = await this.accounts
        .findOne({ accountId: change.accountId })
        .session(session);
      if (!account) throw new BadRequestException('Account not found.');
      const previous = account.email;
      account.email = change.email;
      account.pendingEmail = '';
      await account.save({ session });
      await this.audits.create(
        [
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
        ],
        { session },
      );
      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction().catch(() => undefined);
      throw error;
    } finally {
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

  private async liveToken(token: string) {
    if (!isResetTokenShape(token)) {
      throw new BadRequestException(EMAIL_CHANGE_INVALID);
    }
    const change = await this.changes
      .findOne({ tokenHash: hashResetToken(token) })
      .lean();
    if (!change) throw new BadRequestException(EMAIL_CHANGE_INVALID);
    if (change.usedAt || change.expiresAt.getTime() <= Date.now()) {
      throw new GoneException(EMAIL_CHANGE_SPENT);
    }
    return change;
  }

  private async assertAvailable(accountId: string, email: string) {
    const taken = await this.accounts
      .findOne({
        accountId: { $ne: accountId },
        $or: [{ email }, { pendingEmail: email }],
      })
      .select('accountId')
      .lean();
    if (taken) throw new BadRequestException(EMAIL_CHANGE_TAKEN);
  }
}
