import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Model } from 'mongoose';
import { checkPassword, isPasswordAcceptable } from '../wealth/rules';
import {
  Account,
  Banking,
  AccountDocumentRecord,
  Investment,
  Session,
} from '../wealth/schemas';
import { cashMask, productMask, PRODUCTS } from '../wealth/figures';
import { SESSION_TTL_MS } from './session-cookie';

const BCRYPT_ROUNDS = 12;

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
export class AuthService {
  private readonly dummyHash = bcrypt.hashSync(
    'invalid-password-placeholder',
    BCRYPT_ROUNDS,
  );

  constructor(
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    @InjectModel(Banking.name) private readonly banking: Model<Banking>,
    @InjectModel(Investment.name)
    private readonly investments: Model<Investment>,
    @InjectModel(AccountDocumentRecord.name)
    private readonly documents: Model<AccountDocumentRecord>,
  ) {}

  async register(
    name: string,
    email: string,
    password: string,
  ): Promise<string> {
    const { firstName, lastName } = splitName(name);
    if (!firstName) throw new BadRequestException('Enter your name.');
    this.assertPassword(password);
    const normalised = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const accountId = String(
        Math.floor(10_000_000 + Math.random() * 90_000_000),
      );
      try {
        await this.accounts.create({
          accountId,
          email: normalised,
          passwordHash,
          firstName,
          lastName,
          membership: 'Gold',
          accountType: 'Personal · Gold',
          baseCurrency: 'GBP · British pound',
          status: 'Active',
          availableCash: 0,
          passwordUpdated: false,
        });
        await this.banking.create({
          accountId,
          currency: 'GBP · British pound',
        });
        await this.investments.insertMany(
          PRODUCTS.map((product) => ({
            accountId,
            key: product.key,
            name: product.name,
            category: product.category,
            mask: productMask(accountId, product.salt),
            invested: 0,
            currentValue: 0,
            profit: 0,
            profitLabel: product.profitLabel,
            status: 'Active',
          })),
        );
        await this.documents.create({
          accountId,
          slug: 'account-opening',
          title: 'Account opening confirmation',
          subtitle: 'Personal account',
          category: 'Account',
          period: `Personal account ${cashMask(accountId)}`,
        });
        return this.openSession(accountId);
      } catch (error) {
        await this.accounts.deleteOne({ accountId });
        await this.banking.deleteOne({ accountId });
        await this.investments.deleteMany({ accountId });
        await this.documents.deleteMany({ accountId });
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

  async login(email: string, password: string): Promise<string> {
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
    return this.openSession(account.accountId);
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) await this.sessions.deleteOne({ token });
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
