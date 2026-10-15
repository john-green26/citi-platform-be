import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { isEmail } from 'class-validator';
import { randomInt } from 'node:crypto';
import { Connection, Model } from 'mongoose';
import { checkPassword, isPasswordAcceptable } from '../wealth/rules';
import { productMask, PRODUCTS } from '../wealth/figures';
import {
  Account,
  AccountDocumentRecord,
  AuditLog,
  Banking,
  Investment,
  Session,
} from '../wealth/schemas';
import {
  assertDeployableAdminPassword,
  DEFAULT_ADMIN_PASSWORD,
} from './admin-password';
import { LoginThrottle } from './login-throttle';
import { INACTIVE_ACCOUNT_MESSAGE } from './messages';
import { AdminNotifyService } from './admin-notify.service';
import { MagicLinkService } from './magic-link.service';
import { MailService } from './mail.service';
import { resetLinkBase } from './password-reset';
import { RateLimitService } from './rate-limit.service';
import { WELCOME_SEND_FAILED } from './welcome-email';
import { roleOf, type Role } from './roles';
import { newSessionRecord } from './session-cookie';

const BCRYPT_ROUNDS = 12;
const DEFAULT_ADMIN_EMAIL = 'admin@platform.com';

export type OpenedAccount = {
  accountId: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  role: Role;
  status: string;
  availableCash: number;
};

export function splitName(name: string): {
  firstName: string;
  lastName: string;
} {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  };
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly throttle: LoginThrottle;
  private readonly dummyHash = bcrypt.hashSync(
    'invalid-password-placeholder',
    BCRYPT_ROUNDS,
  );

  constructor(
    private readonly config: ConfigService,
    @InjectConnection() private readonly connection: Connection,
    private readonly rates: RateLimitService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    @InjectModel(Banking.name) private readonly banking: Model<Banking>,
    @InjectModel(Investment.name)
    private readonly investments: Model<Investment>,
    @InjectModel(AccountDocumentRecord.name)
    private readonly documents: Model<AccountDocumentRecord>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
    private readonly alerts: AdminNotifyService,
    private readonly mail: MailService,
    private readonly magicLinks: MagicLinkService,
  ) {
    this.throttle = new LoginThrottle(this.rates);
  }

  async onModuleInit(): Promise<void> {
    await this.ensurePlatformAdmin(false);
  }

  /** Creates the configured administrator, or resets its role and password. */
  async seedAdmin(): Promise<{ status: 'created' | 'reset'; email: string }> {
    const result = await this.ensurePlatformAdmin(true);
    return {
      status: result.status === 'reset' ? 'reset' : 'created',
      email: result.email,
    };
  }

  private adminCredentials(): { email: string; password: string } {
    const configuredEmail = this.config.get<string>('ADMIN_EMAIL')?.trim();
    const configuredPassword = this.config.get<string>('ADMIN_PASSWORD');
    return {
      email: (configuredEmail || DEFAULT_ADMIN_EMAIL).toLowerCase(),
      password:
        configuredPassword === undefined || configuredPassword === ''
          ? DEFAULT_ADMIN_PASSWORD
          : configuredPassword,
    };
  }

  private async ensurePlatformAdmin(reset: boolean): Promise<{
    status: 'created' | 'reset' | 'unchanged';
    email: string;
  }> {
    const { email, password } = this.adminCredentials();
    assertDeployableAdminPassword(password);
    if (!isEmail(email)) {
      throw new Error('ADMIN_EMAIL must be a valid email address.');
    }
    if (password.length > 72) {
      throw new Error('ADMIN_PASSWORD must be 72 characters or fewer.');
    }
    try {
      this.assertPassword(password);
    } catch {
      throw new Error('ADMIN_PASSWORD does not meet the password rules.');
    }
    let existing = await this.accounts.findOne({ email }).lean();
    if (!existing) {
      try {
        await this.openAccount({
          name: 'Platform Admin',
          email,
          password,
          role: 'ADMIN',
          actorId: 'system',
          ip: '',
          action: 'ADMIN_BOOTSTRAPPED',
        });
        return { status: 'created', email };
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error;
        existing = await this.accounts.findOne({ email }).lean();
        if (!existing) throw error;
      }
    }
    if (!reset) {
      if (roleOf(existing) !== 'ADMIN') {
        await this.accounts.updateOne(
          { accountId: existing.accountId },
          {
            role: 'ADMIN',
            userId: existing.userId || existing.accountId,
          },
        );
        await this.audits.create({
          actorId: 'system',
          action: 'ADMIN_BOOTSTRAPPED',
          entityType: 'CLIENT',
          entityId: existing.accountId,
          previousValue: { role: roleOf(existing) },
          newValue: { role: 'ADMIN', email, accountId: existing.accountId },
          ipAddress: '',
          timestamp: new Date(),
          description: 'Promoted an existing account to administrator.',
        });
      }
      return { status: 'unchanged', email };
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await this.accounts.updateOne(
      { accountId: existing.accountId },
      {
        role: 'ADMIN',
        passwordHash,
        userId: existing.userId || existing.accountId,
      },
    );
    await this.audits.create({
      actorId: 'system',
      action: 'ADMIN_SEEDED',
      entityType: 'CLIENT',
      entityId: existing.accountId,
      previousValue: { role: roleOf(existing) },
      newValue: { role: 'ADMIN', email, accountId: existing.accountId },
      ipAddress: '',
      timestamp: new Date(),
      description: 'Reset the administrator account from seed:admin.',
    });
    return { status: 'reset', email };
  }

  /**
   * Opens a client account with the password the administrator typed.
   * When mail is configured, that same password is emailed once. If that
   * send is refused, the account is removed. When mail is not configured,
   * the account is still opened and no email is sent.
   */
  async createClient(input: {
    name: string;
    email: string;
    temporaryPassword: string;
    actorId: string;
    ip: string;
  }): Promise<OpenedAccount & { emailSent: boolean }> {
    const password = input.temporaryPassword;
    if (typeof password !== 'string' || password.trim() === '') {
      throw new UnprocessableEntityException('Enter a temporary password.');
    }
    this.assertPassword(password);
    const opened = await this.openAccount({
      ...input,
      password,
      role: 'CLIENT',
      action: 'CLIENT_CREATED',
    });
    if (!this.mail.isConfigured()) {
      return { ...opened, emailSent: false };
    }
    try {
      await this.magicLinks.sendWelcome({
        accountId: opened.accountId,
        name: opened.displayName,
        email: opened.email,
        password,
        loginUrl: resetLinkBase(
          this.config.get<string>('APP_URL'),
          this.config.get<string>('CORS_ORIGIN'),
        ),
        ip: input.ip,
      });
    } catch {
      await this.deleteOpenedAccount(opened.accountId);
      throw new BadGatewayException(WELCOME_SEND_FAILED);
    }
    await this.audits.create({
      actorId: input.actorId,
      action: 'WELCOME_SENT',
      entityType: 'CLIENT',
      entityId: opened.accountId,
      previousValue: null,
      newValue: { email: opened.email },
      ipAddress: input.ip,
      timestamp: new Date(),
      description: 'Sent the account welcome email.',
    });
    return { ...opened, emailSent: true };
  }

  /**
   * Checks the password. When the account has an authenticator enrolled the
   * session is not opened yet; the caller gets a short-lived challenge and
   * must present a code first.
   */
  async login(
    email: string,
    password: string,
  ): Promise<
    | { kind: 'session'; token: string; role: Role }
    | { kind: 'mfa'; accountId: string; role: Role }
  > {
    const normalised = email.trim().toLowerCase();
    const attempts = `signin:${normalised}`;
    await this.throttle.assertAllowed(attempts);
    const account = await this.accounts
      .findOne({ email: normalised })
      .select('+passwordHash')
      .lean();
    const hash = account?.passwordHash || this.dummyHash;
    const matches = await bcrypt.compare(password, hash);
    if (!account || !matches || account.status !== 'Active') {
      await this.throttle.recordFailure(attempts);
      await this.throttle.assertAllowed(attempts);
      if (!account || !matches) {
        throw new UnauthorizedException('Email or password is incorrect.');
      }
      throw new UnauthorizedException({
        statusCode: 401,
        message: INACTIVE_ACCOUNT_MESSAGE,
      });
    }
    await this.throttle.recordSuccess(attempts);
    if (account.mfaEnabled) {
      return {
        kind: 'mfa',
        accountId: account.accountId,
        role: roleOf(account),
      };
    }
    return {
      kind: 'session',
      token: await this.openSession(account.accountId),
      role: roleOf(account),
    };
  }

  /** Opens a session after the authenticator code was accepted. */
  async signInVerified(
    accountId: string,
  ): Promise<{ token: string; role: Role }> {
    const account = await this.accounts.findOne({ accountId }).lean();
    if (!account || account.status !== 'Active') {
      throw new UnauthorizedException({
        statusCode: 401,
        message: INACTIVE_ACCOUNT_MESSAGE,
      });
    }
    return { token: await this.openSession(accountId), role: roleOf(account) };
  }

  /** A completed password reset clears that email's failed-attempt counter. */
  async clearSignInLock(email: string): Promise<void> {
    await this.throttle.recordSuccess(`signin:${email.trim().toLowerCase()}`);
  }

  async revokeSessions(accountId: string, keepToken?: string): Promise<number> {
    const filter: { accountId: string; token?: { $ne: string } } = {
      accountId,
    };
    if (keepToken) filter.token = { $ne: keepToken };
    const result = await this.sessions.updateMany(filter, {
      $set: { revokedAt: new Date() },
    });
    return result.modifiedCount;
  }

  /** Revokes every session except the one making the request. */
  async revokeOtherSessions(
    accountId: string,
    keepToken: string | undefined,
    ip: string,
  ): Promise<{ revoked: number }> {
    if (!keepToken) throw new UnauthorizedException();
    const revoked = await this.revokeSessions(accountId, keepToken);
    await this.audits.create({
      actorId: accountId,
      action: 'SESSIONS_REVOKED',
      entityType: 'CLIENT',
      entityId: accountId,
      previousValue: null,
      newValue: { revoked },
      ipAddress: ip,
      timestamp: new Date(),
      description:
        'Signed out every other session. The current session was kept.',
    });
    await this.alerts.notify({
      key: `sessions-${accountId}-${Date.now()}`,
      title: 'Other sessions signed out',
      body: `Account ${accountId} signed out ${revoked} other session${revoked === 1 ? '' : 's'}.`,
      href: '/admin/clients',
    });
    return { revoked };
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) await this.sessions.deleteOne({ token });
  }

  /**
   * Reads the session cookie without requiring one. A missing or revoked
   * session is signed out. An inactive account stays distinct from that.
   */
  async describeSession(
    token: string | undefined,
  ): Promise<
    | { state: 'none' }
    | { state: 'inactive' }
    | { state: 'active'; account: Account }
  > {
    if (!token) return { state: 'none' };
    const session = await this.sessions
      .findOne({ token, expiresAt: { $gt: new Date() } })
      .lean();
    if (!session) return { state: 'none' };
    const account = await this.accounts
      .findOne({ accountId: session.accountId })
      .lean();
    if (!account) return { state: 'none' };
    if (account.status !== 'Active') return { state: 'inactive' };
    if (session.revokedAt) return { state: 'none' };
    return { state: 'active', account };
  }

  /** An administrator sets another administrator's password. No email reset. */
  async replaceAdministratorPassword(input: {
    actorId: string;
    targetId: string;
    password: string;
    currentPassword: string;
    ip: string;
  }): Promise<{ status: 'Updated' }> {
    const actor = await this.accounts
      .findOne({ accountId: input.actorId })
      .select('+passwordHash');
    if (!actor?.passwordHash) throw new UnauthorizedException();
    const currentMatches = await bcrypt.compare(
      input.currentPassword,
      actor.passwordHash,
    );
    if (!currentMatches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }
    if (input.actorId === input.targetId) {
      throw new BadRequestException(
        'Use security settings to change your own password.',
      );
    }
    const target = await this.accounts.findOne({ accountId: input.targetId });
    if (!target || roleOf(target) !== 'ADMIN') {
      throw new NotFoundException('Administrator not found.');
    }
    this.assertPassword(input.password);
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    await this.accounts.updateOne(
      { accountId: target.accountId },
      { passwordHash, passwordUpdated: true },
    );
    await this.revokeSessions(target.accountId);
    await this.audits.create({
      actorId: input.actorId,
      action: 'PASSWORD_CHANGED',
      entityType: 'CLIENT',
      entityId: target.accountId,
      previousValue: null,
      newValue: { accountId: target.accountId, role: 'ADMIN' },
      ipAddress: input.ip,
      timestamp: new Date(),
      description: `Set a new password for administrator ${target.accountId}`,
    });
    await this.alerts.notify({
      key: `password-admin-${target.accountId}-${Date.now()}`,
      title: 'Administrator password changed',
      body: `The password for administrator ${target.accountId} was replaced. Their sessions were signed out.`,
      href: '/admin/settings',
    });
    return { status: 'Updated' };
  }

  private async openAccount(input: {
    name: string;
    email: string;
    password: string;
    role: Role;
    actorId: string;
    ip: string;
    action: string;
  }): Promise<OpenedAccount> {
    const { firstName, lastName } = splitName(input.name);
    if (!firstName) throw new BadRequestException('Enter a name.');
    this.assertPassword(input.password);
    const email = input.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const accountId = String(randomInt(10_000_000, 100_000_000));
      const session = await this.connection.startSession();
      try {
        session.startTransaction();
        await this.accounts.create(
          [
            {
              accountId,
              userId: accountId,
              email,
              passwordHash,
              firstName,
              lastName,
              role: input.role,
              membership: input.role === 'ADMIN' ? 'Staff' : 'Gold',
              accountType:
                input.role === 'ADMIN' ? 'Administrator' : 'Personal · Gold',
              baseCurrency: 'GBP · British pound',
              status: 'Active',
              availableCash: 0,
              passwordUpdated: input.role === 'ADMIN',
            },
          ],
          { session },
        );
        await this.banking.create(
          [{ accountId, currency: 'GBP · British pound' }],
          { session },
        );
        await this.investments.insertMany(
          PRODUCTS.map((product) => ({
            accountId,
            clientId: accountId,
            key: product.key,
            investmentId: `${accountId}:${product.key}`,
            name: product.name,
            category: product.category,
            type: product.category,
            mask: productMask(accountId, product.salt),
            invested: 0,
            currentValue: 0,
            profit: 0,
            profitLabel: product.profitLabel,
            status: 'Active',
            currency: 'GBP',
            createdBy: input.actorId,
            updatedBy: input.actorId,
          })),
          { session },
        );
        if (input.role === 'CLIENT') {
          await this.documents.create(
            [
              {
                accountId,
                slug: 'account-opening',
                title: 'Account opening confirmation',
                subtitle: 'Personal account',
                category: 'Account',
                period: `Personal account •••• ${accountId.slice(-4)}`,
              },
            ],
            { session },
          );
        }
        await this.audits.create(
          [
            {
              actorId: input.actorId,
              action: input.action,
              entityType: 'CLIENT',
              entityId: accountId,
              previousValue: null,
              newValue: {
                accountId,
                email,
                firstName,
                lastName,
                role: input.role,
              },
              ipAddress: input.ip,
              timestamp: new Date(),
              description:
                input.action === 'ADMIN_BOOTSTRAPPED'
                  ? 'Seeded an administrator account.'
                  : `Created client account ${accountId}`,
            },
          ],
          { session },
        );
        await session.commitTransaction();
        const opened: OpenedAccount = {
          accountId,
          email,
          firstName,
          lastName,
          displayName: [firstName, lastName].filter(Boolean).join(' '),
          role: input.role,
          status: 'Active',
          availableCash: 0,
        };
        return opened;
      } catch (error) {
        await session.abortTransaction().catch(() => undefined);
        if (duplicateField(error) === 'email') {
          throw new ConflictException(
            'An account with that email already exists.',
          );
        }
        if (duplicateField(error) === 'accountId' && attempt < 4) continue;
        throw error;
      } finally {
        await session.endSession();
      }
    }
    throw new ConflictException('Could not open an account. Try again.');
  }

  private assertPassword(password: string): void {
    if (password.length > 72) {
      throw new BadRequestException(
        'Use a password of 72 characters or fewer.',
      );
    }
    const check = checkPassword(password, password);
    if (!isPasswordAcceptable(check)) {
      throw new BadRequestException(
        'Use 8 or more characters with an uppercase letter, a lowercase letter, and a number or symbol.',
      );
    }
  }

  private async deleteOpenedAccount(accountId: string): Promise<void> {
    await this.accounts.deleteOne({ accountId });
    await this.banking.deleteOne({ accountId });
    await this.investments.deleteMany({ accountId });
    await this.documents.deleteMany({ accountId });
    await this.audits.deleteMany({ entityId: accountId });
    await this.magicLinks.removeForAccount(accountId);
  }

  private async openSession(accountId: string): Promise<string> {
    const record = newSessionRecord(accountId);
    await this.sessions.create(record);
    return record.token;
  }
}

function duplicateField(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error))
    return undefined;
  if ((error as { code?: number }).code !== 11000) return undefined;
  const pattern = (error as { keyPattern?: Record<string, unknown> })
    .keyPattern;
  return pattern ? Object.keys(pattern)[0] : undefined;
}
