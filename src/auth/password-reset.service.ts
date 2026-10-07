import {
  BadGatewayException,
  BadRequestException,
  GoneException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { checkPassword, isPasswordAcceptable } from '../wealth/rules';
import { Account, AuditLog, PasswordReset } from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { INACTIVE_ACCOUNT_MESSAGE } from './messages';
import { MfaService } from './mfa.service';
import {
  hashResetToken,
  isResetTokenShape,
  maskEmail,
  newResetToken,
  PASSWORD_RESET_INVALID,
  PASSWORD_RESET_SEND_FAILED,
  PASSWORD_RESET_SPENT,
  passwordResetRefusal,
  resetEmail,
  resetLink,
  resetLinkBase,
  resetTtlMs,
} from './password-reset';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly auth: AuthService,
    private readonly mfa: MfaService,
    private readonly alerts: AdminNotifyService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(PasswordReset.name)
    private readonly resets: Model<PasswordReset>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
  ) {}

  /**
   * Emails a single-use link. The response is the same whether or not the
   * address has an account, so the form cannot be used to list customers.
   * Without a mail transport the request is refused rather than pretending.
   */
  async request(
    email: string,
    ip: string,
  ): Promise<{ sent: true; expiresInMinutes: number }> {
    if (!this.mail.isConfigured()) {
      throw new ServiceUnavailableException(
        passwordResetRefusal(
          this.config.get<string>('MAIL_HOST'),
          this.config.get<string>('MAIL_FROM'),
        ),
      );
    }
    const ttlMs = resetTtlMs(
      this.config.get<string>('PASSWORD_RESET_TTL_MINUTES'),
    );
    const minutes = Math.round(ttlMs / 60_000);
    const normalised = email.trim().toLowerCase();
    const account = await this.accounts
      .findOne({ email: normalised, status: 'Active' })
      .lean();
    if (!account) return { sent: true, expiresInMinutes: minutes };

    const token = newResetToken();
    const tokenHash = hashResetToken(token);
    const expiresAt = new Date(Date.now() + ttlMs);
    // A new request retires older links for the same account.
    await this.resets.updateMany(
      { accountId: account.accountId, usedAt: null },
      { $set: { usedAt: new Date() } },
    );
    await this.resets.create({
      tokenHash,
      accountId: account.accountId,
      expiresAt,
      usedAt: null,
      requestIp: ip,
    });
    const base = resetLinkBase(
      this.config.get<string>('APP_URL'),
      this.config.get<string>('CORS_ORIGIN'),
    );
    const message = resetEmail({ link: resetLink(base, token), minutes });
    try {
      await this.mail.send({ to: account.email, ...message });
    } catch (error) {
      await this.resets.deleteOne({ tokenHash });
      console.error(
        `Password reset email failed: ${error instanceof Error ? error.message : 'send error'}`,
      );
      throw new BadGatewayException(PASSWORD_RESET_SEND_FAILED);
    }
    await this.audits.create({
      actorId: account.accountId,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'CLIENT',
      entityId: account.accountId,
      previousValue: null,
      newValue: { expiresAt },
      ipAddress: ip,
      timestamp: new Date(),
      description: 'Sent a password reset link.',
    });
    return { sent: true, expiresInMinutes: minutes };
  }

  /** Tells the reset page whether the link can still be used, before a password is typed. */
  async validate(token: string): Promise<{
    valid: true;
    email: string;
    expiresAt: Date;
    mfaRequired: boolean;
  }> {
    const { reset, account } = await this.liveToken(token);
    return {
      valid: true,
      email: maskEmail(account.email),
      expiresAt: reset.expiresAt,
      mfaRequired: account.mfaEnabled,
    };
  }

  async complete(input: {
    token: string;
    password: string;
    confirm: string;
    code?: string;
    ip: string;
  }): Promise<{ status: 'Updated' }> {
    this.assertPassword(input.password, input.confirm);
    const { reset, account } = await this.liveToken(input.token);
    if (account.mfaEnabled) {
      // An emailed link alone must not get past the authenticator.
      await this.mfa.assertSignInCode(account.accountId, input.code);
    }
    const spent = await this.resets.findOneAndUpdate(
      { _id: reset._id, usedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { usedAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!spent) throw new GoneException(PASSWORD_RESET_SPENT);
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    await this.accounts.updateOne(
      { accountId: account.accountId },
      { passwordHash, passwordUpdated: true },
    );
    await this.auth.revokeSessions(account.accountId);
    await this.auth.clearSignInLock(account.email);
    await this.audits.create({
      actorId: account.accountId,
      action: 'PASSWORD_RESET',
      entityType: 'CLIENT',
      entityId: account.accountId,
      previousValue: null,
      newValue: { accountId: account.accountId },
      ipAddress: input.ip,
      timestamp: new Date(),
      description: 'Password reset from an emailed link.',
    });
    await this.alerts.notify({
      key: `password-reset-${account.accountId}-${Date.now()}`,
      title: 'Password reset',
      body: `Account ${account.accountId} reset their password from an emailed link. Every session was signed out.`,
      href: '/admin/clients',
    });
    return { status: 'Updated' };
  }

  private async liveToken(token: string) {
    if (!isResetTokenShape(token)) {
      throw new BadRequestException(PASSWORD_RESET_INVALID);
    }
    const reset = await this.resets
      .findOne({ tokenHash: hashResetToken(token) })
      .lean();
    if (!reset) throw new BadRequestException(PASSWORD_RESET_INVALID);
    if (reset.usedAt || reset.expiresAt.getTime() <= Date.now()) {
      throw new GoneException(PASSWORD_RESET_SPENT);
    }
    const account = await this.accounts
      .findOne({ accountId: reset.accountId })
      .lean();
    if (!account) throw new BadRequestException(PASSWORD_RESET_INVALID);
    if (account.status !== 'Active') {
      throw new UnauthorizedException({
        statusCode: 401,
        message: INACTIVE_ACCOUNT_MESSAGE,
      });
    }
    return { reset, account };
  }

  private assertPassword(password: string, confirm: string): void {
    if (password.length > 72) {
      throw new BadRequestException(
        'Use a password of 72 characters or fewer.',
      );
    }
    if (!isPasswordAcceptable(checkPassword(password, confirm))) {
      throw new BadRequestException(
        'Your password should include 8+ characters, an uppercase letter, a lowercase letter, and a number or symbol, and both entries must match.',
      );
    }
  }
}
