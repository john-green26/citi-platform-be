import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Model } from 'mongoose';
import { Account, AuditLog, MfaChallenge } from '../wealth/schemas';
import { AdminNotifyService } from './admin-notify.service';
import { LoginThrottle } from './login-throttle';
import { mfaStatus } from './password-reset';
import { RateLimitService } from './rate-limit.service';
import {
  generateSecret,
  isCodeShape,
  otpauthUri,
  TOTP_DIGITS,
  TOTP_PERIOD_SECONDS,
  verifyTotp,
} from './totp';

export const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const MFA_CODE_INCORRECT = 'That code is not correct.';
export const MFA_CODE_REQUIRED =
  'Enter the 6-digit code from your authenticator app.';
const DEFAULT_ISSUER = 'Citi Prime Brokerage';

@Injectable()
export class MfaService {
  private readonly throttle: LoginThrottle;

  constructor(
    private readonly config: ConfigService,
    rates: RateLimitService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(MfaChallenge.name)
    private readonly challenges: Model<MfaChallenge>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
    private readonly alerts: AdminNotifyService,
  ) {
    this.throttle = new LoginThrottle(rates);
  }

  issuer(): string {
    return this.config.get<string>('MFA_ISSUER')?.trim() || DEFAULT_ISSUER;
  }

  status(account: Pick<Account, 'mfaEnabled'> & { mfaPendingSecret?: string }) {
    return mfaStatus({
      enrolled: account.mfaEnabled,
      pending: Boolean(account.mfaPendingSecret),
    });
  }

  async statusFor(accountId: string) {
    const account = await this.accounts
      .findOne({ accountId })
      .select('+mfaPendingSecret mfaEnabled')
      .lean();
    if (!account) throw new NotFoundException('Account not found');
    return this.status(account);
  }

  /** Creates a pending secret. Nothing changes at sign-in until a code confirms it. */
  async beginEnrolment(accountId: string) {
    const account = await this.accounts.findOne({ accountId }).lean();
    if (!account) throw new NotFoundException('Account not found');
    if (account.mfaEnabled) {
      throw new BadRequestException(
        'An authenticator is already enrolled. Turn it off before adding another.',
      );
    }
    const secret = generateSecret();
    await this.accounts.updateOne(
      { accountId },
      { $set: { mfaPendingSecret: secret } },
    );
    return {
      enrolled: false,
      pending: true,
      method: 'totp' as const,
      issuer: this.issuer(),
      account: account.email,
      secret,
      otpauth: otpauthUri({
        issuer: this.issuer(),
        account: account.email,
        secret,
      }),
      digits: TOTP_DIGITS,
      period: TOTP_PERIOD_SECONDS,
    };
  }

  /** Confirms the pending secret with a live code. Only then is it used at sign-in. */
  async confirmEnrolment(accountId: string, code: string, ip: string) {
    const account = await this.accounts
      .findOne({ accountId })
      .select('+mfaPendingSecret')
      .lean();
    if (!account) throw new NotFoundException('Account not found');
    if (!account.mfaPendingSecret) {
      throw new BadRequestException(
        'Start enrolment first to get a secret for your authenticator app.',
      );
    }
    const key = `mfa:${accountId}`;
    await this.throttle.assertAllowed(key);
    const step = verifyTotp(account.mfaPendingSecret, code);
    if (step === null) {
      await this.throttle.recordFailure(key);
      await this.throttle.assertAllowed(key);
      throw new UnauthorizedException(MFA_CODE_INCORRECT);
    }
    await this.throttle.recordSuccess(key);
    await this.accounts.updateOne(
      { accountId },
      {
        $set: {
          mfaSecret: account.mfaPendingSecret,
          mfaPendingSecret: '',
          mfaEnabled: true,
          mfaEnrolledAt: new Date(),
          mfaLastStep: step,
        },
      },
    );
    await this.audit(accountId, accountId, 'MFA_ENROLLED', ip, {
      enrolled: true,
    });
    await this.alerts.notify({
      key: `mfa-enrolled-${accountId}-${Date.now()}`,
      title: 'Authenticator enrolled',
      body: `Account ${accountId} turned on two-factor authentication.`,
      href: '/admin/clients',
    });
    return mfaStatus({ enrolled: true });
  }

  /** Turning MFA off needs the password and a current code. */
  async disable(accountId: string, password: string, code: string, ip: string) {
    const account = await this.accounts
      .findOne({ accountId })
      .select('+passwordHash +mfaSecret')
      .lean();
    if (!account) throw new NotFoundException('Account not found');
    if (!account.mfaEnabled) {
      throw new BadRequestException('An authenticator is not enrolled.');
    }
    const matches = await bcrypt.compare(password, account.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }
    await this.checkCode(account, code);
    await this.accounts.updateOne(
      { accountId },
      {
        $set: {
          mfaSecret: '',
          mfaPendingSecret: '',
          mfaEnabled: false,
          mfaLastStep: -1,
        },
        $unset: { mfaEnrolledAt: 1 },
      },
    );
    await this.audit(accountId, accountId, 'MFA_DISABLED', ip, {
      enrolled: false,
    });
    await this.alerts.notify({
      key: `mfa-disabled-${accountId}-${Date.now()}`,
      title: 'Authenticator turned off',
      body: `Account ${accountId} turned off two-factor authentication.`,
      href: '/admin/clients',
    });
    return mfaStatus({ enrolled: false });
  }

  /** An administrator clears a locked-out client's authenticator. Audited. */
  async resetForClient(actorId: string, accountId: string, ip: string) {
    const account = await this.accounts
      .findOne({ accountId, role: { $ne: 'ADMIN' } })
      .lean();
    if (!account) throw new NotFoundException('Client not found');
    await this.accounts.updateOne(
      { accountId },
      {
        $set: {
          mfaSecret: '',
          mfaPendingSecret: '',
          mfaEnabled: false,
          mfaLastStep: -1,
        },
        $unset: { mfaEnrolledAt: 1 },
      },
    );
    await this.challenges.deleteMany({ accountId });
    await this.audit(actorId, accountId, 'MFA_RESET', ip, {
      enrolled: false,
      by: actorId,
    });
    await this.alerts.notify({
      key: `mfa-reset-${accountId}-${Date.now()}`,
      title: 'Authenticator reset',
      body: `An administrator reset two-factor authentication for client ${accountId}.`,
      href: '/admin/clients',
    });
    return mfaStatus({ enrolled: false });
  }

  async openChallenge(accountId: string): Promise<string> {
    const token = randomBytes(32).toString('hex');
    await this.challenges.create({
      token,
      accountId,
      expiresAt: new Date(Date.now() + MFA_CHALLENGE_TTL_MS),
    });
    return token;
  }

  /**
   * Second sign-in step. The challenge is consumed once a code is accepted.
   * Wrong codes count against the per-account lockout (8 per 15 minutes).
   */
  async completeChallenge(token: string, code: string): Promise<string> {
    const challenge = await this.challenges
      .findOne({ token, expiresAt: { $gt: new Date() } })
      .lean();
    if (!challenge) {
      throw new UnauthorizedException(
        'This sign-in has expired. Enter your email and password again.',
      );
    }
    await this.assertSignInCode(challenge.accountId, code);
    await this.challenges.deleteOne({ token });
    return challenge.accountId;
  }

  /**
   * Checks a code against the confirmed secret only. Codes for a pending
   * (never confirmed) secret are refused, and a step is accepted once.
   */
  async assertSignInCode(
    accountId: string,
    code: string | undefined,
  ): Promise<void> {
    const account = await this.accounts
      .findOne({ accountId })
      .select('+mfaSecret')
      .lean();
    if (!account) throw new NotFoundException('Account not found');
    if (!account.mfaEnabled || !account.mfaSecret) {
      throw new BadRequestException('An authenticator is not enrolled.');
    }
    await this.checkCode(account, code);
  }

  private async checkCode(
    account: Pick<Account, 'accountId' | 'mfaSecret' | 'mfaLastStep'>,
    code: string | undefined,
  ): Promise<void> {
    if (!isCodeShape(code)) {
      throw new UnauthorizedException(MFA_CODE_REQUIRED);
    }
    const key = `mfa:${account.accountId}`;
    await this.throttle.assertAllowed(key);
    const step = verifyTotp(account.mfaSecret, code, {
      afterStep: account.mfaLastStep ?? -1,
    });
    if (step === null) {
      await this.throttle.recordFailure(key);
      await this.throttle.assertAllowed(key);
      throw new UnauthorizedException(MFA_CODE_INCORRECT);
    }
    // Claim the step atomically so a parallel request with the same code loses.
    const claimed = await this.accounts.updateOne(
      { accountId: account.accountId, mfaLastStep: { $lt: step } },
      { $set: { mfaLastStep: step } },
    );
    if (claimed.modifiedCount !== 1) {
      await this.throttle.recordFailure(key);
      throw new UnauthorizedException(MFA_CODE_INCORRECT);
    }
    await this.throttle.recordSuccess(key);
  }

  private async audit(
    actorId: string,
    accountId: string,
    action: string,
    ip: string,
    value: Record<string, unknown>,
  ) {
    await this.audits.create({
      actorId,
      action,
      entityType: 'CLIENT',
      entityId: accountId,
      previousValue: null,
      newValue: value,
      ipAddress: ip,
      timestamp: new Date(),
      description:
        action === 'MFA_ENROLLED'
          ? 'Enrolled an authenticator app.'
          : action === 'MFA_DISABLED'
            ? 'Turned off the authenticator app.'
            : `Administrator ${actorId} reset the authenticator for ${accountId}.`,
    });
  }
}
