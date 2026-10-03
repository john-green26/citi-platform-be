import {
  BadRequestException,
  ConflictException,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { isEmail } from 'class-validator';
import { randomBytes } from 'node:crypto';
import { Model } from 'mongoose';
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
import { roleOf, type Role } from './roles';
import { SESSION_TTL_MS } from './session-cookie';

const BCRYPT_ROUNDS = 12;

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
  private readonly dummyHash = bcrypt.hashSync(
    'invalid-password-placeholder',
    BCRYPT_ROUNDS,
  );

  constructor(
    private readonly config: ConfigService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    @InjectModel(Banking.name) private readonly banking: Model<Banking>,
    @InjectModel(Investment.name)
    private readonly investments: Model<Investment>,
    @InjectModel(AccountDocumentRecord.name)
    private readonly documents: Model<AccountDocumentRecord>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
  ) {}

  async onModuleInit(): Promise<void> {
    const email =
      this.config.get<string>('ADMIN_EMAIL')?.trim().toLowerCase() ?? '';
    const password = this.config.get<string>('ADMIN_PASSWORD') ?? '';
    if (!email || !password) return;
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
    const adminExists = await this.accounts.exists({ role: 'ADMIN' });
    if (adminExists) return;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const existing = await this.accounts.findOne({ email }).lean();
    if (existing) {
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
        action: 'ADMIN_BOOTSTRAPPED',
        entityType: 'CLIENT',
        entityId: existing.accountId,
        previousValue: { role: roleOf(existing) },
        newValue: { role: 'ADMIN', email, accountId: existing.accountId },
        ipAddress: '',
        timestamp: new Date(),
        description:
          'Bootstrapped the first administrator from the environment.',
      });
      return;
    }
    await this.openAccount({
      name: 'Platform Admin',
      email,
      password,
      role: 'ADMIN',
      actorId: 'system',
      ip: '',
      action: 'ADMIN_BOOTSTRAPPED',
    });
  }

  createClient(input: {
    name: string;
    email: string;
    password: string;
    actorId: string;
    ip: string;
  }): Promise<OpenedAccount> {
    return this.openAccount({
      ...input,
      role: 'CLIENT',
      action: 'CLIENT_CREATED',
    });
  }

  async login(
    email: string,
    password: string,
  ): Promise<{ token: string; role: Role }> {
    const normalised = email.trim().toLowerCase();
    const account = await this.accounts
      .findOne({ email: normalised })
      .select('+passwordHash')
      .lean();
    const hash = account?.passwordHash || this.dummyHash;
    const matches = await bcrypt.compare(password, hash);
    if (!account || !matches) {
      throw new UnauthorizedException('Email or password is incorrect.');
    }
    return {
      token: await this.openSession(account.accountId),
      role: roleOf(account),
    };
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) await this.sessions.deleteOne({ token });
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
      const accountId = String(
        Math.floor(10_000_000 + Math.random() * 90_000_000),
      );
      try {
        await this.accounts.create({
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
        });
        await this.banking.create({
          accountId,
          currency: 'GBP · British pound',
        });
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
        );
        if (input.role === 'CLIENT') {
          await this.documents.create({
            accountId,
            slug: 'account-opening',
            title: 'Account opening confirmation',
            subtitle: 'Personal account',
            category: 'Account',
            period: `Personal account •••• ${accountId.slice(-4)}`,
          });
        }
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
        await this.audits.create({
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
            input.role === 'ADMIN'
              ? 'Bootstrapped the first administrator from the environment.'
              : `Created client account ${accountId}`,
        });
        return opened;
      } catch (error) {
        await this.accounts.deleteOne({ accountId });
        await this.banking.deleteOne({ accountId });
        await this.investments.deleteMany({ accountId });
        await this.documents.deleteMany({ accountId });
        await this.audits.deleteMany({
          entityId: accountId,
          action: input.action,
        });
        if (duplicateField(error) === 'email') {
          throw new ConflictException(
            'An account with that email already exists.',
          );
        }
        if (duplicateField(error) === 'accountId' && attempt < 4) continue;
        throw error;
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

  private async openSession(accountId: string): Promise<string> {
    const token = randomBytes(32).toString('hex');
    await this.sessions.create({
      token,
      accountId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });
    return token;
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
