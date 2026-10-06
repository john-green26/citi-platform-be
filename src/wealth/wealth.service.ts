import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { isEmail } from 'class-validator';
import { ClientSession, Connection, Model } from 'mongoose';
import {
  buildAllocation,
  buildPerformance,
  cashMask,
  productByKey,
  roundMoney,
  summarise,
  todayStamp,
} from './figures';
import { AuthService } from '../auth/auth.service';
import { roleOf } from '../auth/roles';
import { pageWindow, parseDay } from './http';
import { isPasswordAcceptable, checkPassword } from './rules';
import {
  Account,
  AccountDocumentRecord,
  AuditLog,
  Banking,
  Investment,
  Notification,
  Transaction,
} from './schemas';

const TITLES = ['Mr', 'Mrs', 'Ms', 'Mx', 'Dr'];
const COUNTRIES = [
  'United Kingdom',
  'United Arab Emirates',
  'India',
  'United States',
  'Ireland',
];
const CURRENCIES = ['GBP · British pound', 'EUR · Euro', 'USD · US dollar'];

@Injectable()
export class WealthService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly auth: AuthService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Banking.name) private readonly banking: Model<Banking>,
    @InjectModel(Investment.name)
    private readonly investments: Model<Investment>,
    @InjectModel(Transaction.name)
    private readonly transactions: Model<Transaction>,
    @InjectModel(AccountDocumentRecord.name)
    private readonly documents: Model<AccountDocumentRecord>,
    @InjectModel(Notification.name)
    private readonly notifications: Model<Notification>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
  ) {}

  health() {
    return { ok: true, storage: 'mongodb', product: 'Citi Prime Brokerage' };
  }

  async bootstrap(accountId: string) {
    const [
      account,
      banking,
      portfolio,
      transactions,
      documents,
      notifications,
    ] = await Promise.all([
      this.getAccount(accountId),
      this.getBanking(accountId),
      this.portfolio(accountId),
      this.listTransactions(accountId),
      this.listDocuments(accountId),
      this.listNotifications(accountId),
    ]);
    return {
      session: {
        signedIn: true,
        passwordUpdated: account.passwordUpdated,
        role: account.role,
      },
      account,
      banking,
      portfolio,
      transactions,
      documents,
      notifications,
    };
  }

  async getAccount(accountId: string) {
    const account = await this.account(accountId);
    const investments = await this.investments
      .find({ accountId })
      .select('currentValue profit')
      .lean();
    return this.presentAccount(account, investments);
  }

  async updateAccount(accountId: string, input: Partial<Account>) {
    const patch: Record<string, string> = {};
    const fields = [
      'title',
      'firstName',
      'lastName',
      'email',
      'homePhone',
      'mobilePhone',
      'countryCode',
      'houseNumber',
      'street',
      'town',
      'postcode',
      'country',
      'dateOfBirth',
    ] as const;
    for (const field of fields) {
      const value = input[field];
      if (typeof value === 'string') patch[field] = value.trim();
    }
    if ('firstName' in patch && !patch.firstName) {
      throw new BadRequestException('Enter a first name.');
    }
    if (patch.title && !TITLES.includes(patch.title)) {
      throw new BadRequestException('Choose a title from the list.');
    }
    if (patch.country && !COUNTRIES.includes(patch.country)) {
      throw new BadRequestException('Choose a country from the list.');
    }
    if (patch.dateOfBirth) {
      patch.dateOfBirth = parseDay(patch.dateOfBirth, 'a date of birth');
      const time = Date.parse(`${patch.dateOfBirth}T00:00:00Z`);
      const year = Number(patch.dateOfBirth.slice(0, 4));
      if (time > Date.now() || year < 1900) {
        throw new UnprocessableEntityException('Enter a valid date of birth.');
      }
    }
    if (patch.email) {
      patch.email = patch.email.toLowerCase();
      if (!isEmail(patch.email))
        throw new BadRequestException('Enter a valid email address.');
      const taken = await this.accounts
        .findOne({ email: patch.email, accountId: { $ne: accountId } })
        .lean();
      if (taken)
        throw new BadRequestException(
          'An account with that email already exists.',
        );
    }
    const before = await this.account(accountId);
    try {
      await this.accounts.updateOne({ accountId }, patch);
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new BadRequestException(
          'An account with that email already exists.',
        );
      }
      throw error;
    }
    const after = await this.account(accountId);
    await this.audits.create({
      actorId: accountId,
      action: 'CLIENT_UPDATED',
      entityType: 'CLIENT',
      entityId: accountId,
      previousValue: this.profileSnapshot(before),
      newValue: this.profileSnapshot(after),
      ipAddress: '',
      timestamp: new Date(),
      description: 'Updated personal details',
    });
    return {
      status: 'Updated',
      reference: 'Profile updated',
      account: await this.getAccount(accountId),
    };
  }

  async getBanking(accountId: string) {
    const record = await this.banking.findOne({ accountId }).lean();
    if (!record) throw new NotFoundException('Banking details not found');
    return this.presentBanking(record);
  }

  async updateBanking(accountId: string, input: Partial<Banking>) {
    const patch: Record<string, string> = {};
    for (const field of [
      'bankName',
      'accountHolder',
      'accountNumberMasked',
      'sortCodeMasked',
      'currency',
    ] as const) {
      const value = input[field];
      if (typeof value === 'string') patch[field] = value.trim();
    }
    if (patch.currency && !CURRENCIES.includes(patch.currency)) {
      throw new BadRequestException(
        'Choose an account currency from the list.',
      );
    }
    const before = await this.getBanking(accountId);
    await this.banking.updateOne({ accountId }, patch);
    const banking = await this.getBanking(accountId);
    await this.audits.create({
      actorId: accountId,
      action: 'CLIENT_UPDATED',
      entityType: 'CLIENT',
      entityId: accountId,
      previousValue: {
        bankName: before.bankName,
        accountHolder: before.accountHolder,
        accountNumberMasked: before.accountNumberMasked,
        sortCodeMasked: before.sortCodeMasked,
        currency: before.currency,
      },
      newValue: {
        bankName: banking.bankName,
        accountHolder: banking.accountHolder,
        accountNumberMasked: banking.accountNumberMasked,
        sortCodeMasked: banking.sortCodeMasked,
        currency: banking.currency,
      },
      ipAddress: '',
      timestamp: new Date(),
      description: 'Updated linked bank details',
    });
    return {
      status: 'Updated',
      reference: 'Bank account updated',
      banking,
    };
  }

  async portfolio(accountId: string) {
    const account = await this.account(accountId);
    const investments = await this.investments.find({ accountId }).lean();
    const summary = summarise(account.availableCash, investments);
    const history = await this.transactions
      .find({ accountId })
      .select('sortKey balanceAfter')
      .lean();
    const mask = cashMask(account.accountId);
    return {
      summary,
      investments: investments.map((item) =>
        this.presentInvestment(item, summary.currentBalance),
      ),
      allocation: buildAllocation(account.availableCash, investments),
      performance: buildPerformance(history),
      cashAccount: {
        label: `Cash account · GBP · ${mask}`,
        mask,
        availableCash: summary.availableCash,
      },
    };
  }

  async listTransactions(
    accountId: string,
    scope?: string,
    window?: { limit?: string; skip?: string },
  ) {
    const query: Record<string, unknown> = { accountId };
    if (scope === 'recent') query.recent = true;
    if (scope === 'deposits') query.deposit = true;
    if (scope === 'funding') query.funding = true;
    let cursor = this.transactions
      .find(query)
      .sort({ sortKey: -1, createdAt: -1 });
    if (window) {
      const frame = pageWindow(undefined, window.limit, window.skip, {
        defaultLimit: 100,
        maxLimit: 500,
      });
      cursor = cursor.skip(frame.skip).limit(frame.pageSize);
    }
    const rows = await cursor.lean();
    return rows.map((row) => this.presentTransaction(row));
  }

  async getTransaction(accountId: string, reference: string) {
    const row = await this.transactions
      .findOne({ accountId, reference })
      .lean();
    if (!row) throw new NotFoundException('Transaction not found');
    return this.presentTransaction(row);
  }

  async createDeposit(accountId: string, amount: number) {
    const value = this.parseAmount(amount);
    return this.withTransaction(async (session) => {
      const previous = await this.accounts.findOneAndUpdate(
        { accountId },
        { $inc: { availableCash: value, nextDepositRef: 1 } },
        { session, returnDocument: 'before' },
      );
      if (!previous) throw new NotFoundException('Account not found');
      const reference = `DEP-${previous.nextDepositRef}`;
      const balanceAfter = await this.totalBalance(accountId, session);
      const stamp = todayStamp();
      const mask = cashMask(accountId);
      const [created] = await this.transactions.create(
        [
          {
            accountId,
            clientId: accountId,
            reference,
            transactionId: reference,
            title: 'Deposit',
            account: `Cash · ${mask}`,
            investment: 'Cash account',
            dateLabel: stamp.dateLabel,
            sortKey: stamp.sortKey,
            status: 'Completed',
            type: 'DEPOSIT',
            amount: value,
            balanceAfter,
            method: 'Bank transfer',
            icon: 'bank',
            recent: true,
            deposit: true,
            funding: true,
            applied: true,
            currency: 'GBP',
            createdBy: accountId,
          },
        ],
        { session },
      );
      await this.notifications.create(
        [
          {
            accountId,
            key: `deposit-${reference}`,
            title: 'Deposit completed',
            body: `${this.pounds(value)} has been added to your available cash.`,
            read: false,
            href: '/funding',
          },
        ],
        { session },
      );
      const fresh = await this.account(accountId, session);
      await this.recordAudit(
        accountId,
        'TRANSACTION_CREATED',
        reference,
        { availableCash: previous.availableCash },
        {
          availableCash: fresh.availableCash,
          amount: value,
          type: 'DEPOSIT',
          status: 'COMPLETED',
        },
        `Deposit ${reference} recorded`,
        session,
      );
      return {
        status: 'Completed',
        reference,
        amount: value,
        method: 'Bank transfer',
        account: `Cash · ${mask}`,
        cashAfter: fresh.availableCash,
        transaction: this.presentTransaction(created.toObject()),
      };
    });
  }

  async createWithdrawal(accountId: string, amount: number) {
    const value = this.parseAmount(amount);
    return this.withTransaction(async (session) => {
      const previous = await this.accounts.findOneAndUpdate(
        { accountId, availableCash: { $gte: value } },
        { $inc: { availableCash: -value, nextWithdrawalRef: 1 } },
        { session, returnDocument: 'before' },
      );
      if (!previous) {
        const account = await this.account(accountId, session);
        throw new BadRequestException({
          code: 'INSUFFICIENT_CASH',
          message: `You have ${this.pounds(account.availableCash)} available. Choose a lower amount or use your full balance.`,
          availableCash: account.availableCash,
        });
      }
      const reference = `WDR-${previous.nextWithdrawalRef}`;
      const banking = await this.banking
        .findOne({ accountId })
        .session(session);
      const destination = banking?.accountNumberMasked
        ? `Linked bank · ${banking.accountNumberMasked}`
        : 'Linked bank account';
      const balanceAfter = await this.totalBalance(accountId, session);
      const stamp = todayStamp();
      const mask = cashMask(accountId);
      const [created] = await this.transactions.create(
        [
          {
            accountId,
            clientId: accountId,
            reference,
            transactionId: reference,
            title: 'Withdrawal',
            account: `Cash · ${mask}`,
            investment: 'Cash account',
            dateLabel: stamp.dateLabel,
            sortKey: stamp.sortKey,
            status: 'Completed',
            type: 'WITHDRAWAL',
            amount: -value,
            balanceAfter,
            method: destination,
            icon: 'up',
            recent: true,
            deposit: false,
            funding: true,
            applied: true,
            currency: 'GBP',
            createdBy: accountId,
          },
        ],
        { session },
      );
      await this.notifications.create(
        [
          {
            accountId,
            key: `withdrawal-${reference}`,
            title: 'Withdrawal completed',
            body: `${this.pounds(value)} has been taken from your available cash.`,
            read: false,
            href: '/funding',
          },
        ],
        { session },
      );
      const fresh = await this.account(accountId, session);
      await this.recordAudit(
        accountId,
        'TRANSACTION_CREATED',
        reference,
        { availableCash: previous.availableCash },
        {
          availableCash: fresh.availableCash,
          amount: -value,
          type: 'WITHDRAWAL',
          status: 'COMPLETED',
        },
        `Withdrawal ${reference} recorded`,
        session,
      );
      return {
        status: 'Completed',
        reference,
        amount: value,
        method: destination,
        account: `Cash · ${mask}`,
        destination,
        cashAfter: fresh.availableCash,
        transaction: this.presentTransaction(created.toObject()),
      };
    });
  }

  async transfer(
    accountId: string,
    key: string,
    amount: number,
    direction: 'in' | 'out',
  ) {
    const product = productByKey(key);
    if (!product) throw new NotFoundException('Account not found');
    const value = this.parseAmount(amount);
    return this.withTransaction(async (session) => {
      const investment = await this.investments
        .findOne({ accountId, key })
        .session(session)
        .lean();
      if (!investment) throw new NotFoundException('Account not found');

      if (direction === 'in') {
        const debited = await this.accounts.findOneAndUpdate(
          { accountId, availableCash: { $gte: value } },
          { $inc: { availableCash: -value, nextTransferRef: 1 } },
          { session, returnDocument: 'before' },
        );
        if (!debited) {
          const account = await this.account(accountId, session);
          throw new BadRequestException({
            code: 'INSUFFICIENT_CASH',
            message: `You have ${this.pounds(account.availableCash)} available. Choose a lower amount.`,
            availableCash: account.availableCash,
          });
        }
        await this.investments.updateOne(
          { accountId, key },
          { $inc: { invested: value, currentValue: value } },
          { session },
        );
        return this.recordTransfer(
          session,
          accountId,
          debited.nextTransferRef,
          product.key,
          product.name,
          -value,
          `Transfer to ${product.name}`,
          'INVESTMENT_PURCHASE',
        );
      }

      const moved = await this.investments.findOneAndUpdate(
        { accountId, key, currentValue: { $gte: value } },
        { $inc: { invested: -value, currentValue: -value } },
        { session, returnDocument: 'before' },
      );
      if (!moved) {
        throw new BadRequestException(
          'That amount is above the balance recorded on this account.',
        );
      }
      const debited = await this.accounts.findOneAndUpdate(
        { accountId },
        { $inc: { availableCash: value, nextTransferRef: 1 } },
        { session, returnDocument: 'before' },
      );
      if (!debited) throw new NotFoundException('Account not found');
      return this.recordTransfer(
        session,
        accountId,
        debited.nextTransferRef,
        product.key,
        product.name,
        value,
        `Transfer from ${product.name}`,
        'INVESTMENT_SALE',
      );
    });
  }

  async listDocuments(accountId: string) {
    const rows = await this.documents.find({ accountId }).lean();
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle,
      category: row.category,
    }));
  }

  async getDocument(accountId: string, slug: string) {
    const row = await this.documents.findOne({ accountId, slug }).lean();
    if (!row) throw new NotFoundException('Document not found');
    const account = await this.account(accountId);
    const investments = await this.investments.find({ accountId }).lean();
    const summary = summarise(account.availableCash, investments);
    const presented = this.presentAccount(account, investments);
    return {
      slug: row.slug,
      eyebrow: 'ACCOUNT DOCUMENT',
      title: row.title,
      period: row.period,
      holderLabel: 'Account holder',
      holder: presented.displayName,
      membershipLabel: 'Membership',
      membership: `${account.membership} account`,
      currentBalance: summary.currentBalance,
      activelyInvested: summary.activelyInvested,
      growthToDate: summary.growthToDate,
      disclaimer:
        'Prepared from the balances recorded on your account. These are your own records, not live market prices.',
      category: row.category,
      subtitle: row.subtitle,
    };
  }

  async listNotifications(accountId: string) {
    const rows = await this.notifications
      .find({ accountId })
      .sort({ read: 1, createdAt: -1 })
      .lean();
    const unread = rows.filter((row) => !row.read).length;
    return {
      unread,
      emptyCopy: 'All caught up — no unread updates',
      items: rows.map((row) => ({
        key: row.key,
        title: row.title,
        body: row.body,
        read: row.read,
        href: row.href,
      })),
    };
  }

  async markNotificationsRead(accountId: string) {
    await this.notifications.updateMany({ accountId }, { read: true });
    return this.listNotifications(accountId);
  }

  async setPassword(
    accountId: string,
    password: string,
    confirm: string,
    keepToken?: string,
  ) {
    if (password.length > 72) {
      throw new BadRequestException(
        'Use a password of 72 characters or fewer.',
      );
    }
    if (!isPasswordAcceptable(checkPassword(password, confirm))) {
      throw new BadRequestException(
        'Your password should include 8+ characters, an uppercase letter, a lowercase letter, and a number or symbol.',
      );
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await this.accounts.updateOne(
      { accountId },
      { passwordHash, passwordUpdated: true },
    );
    await this.auth.revokeSessions(accountId, keepToken);
    return { status: 'Updated', reference: 'Security updated' };
  }

  private async recordTransfer(
    session: ClientSession,
    accountId: string,
    sequence: number,
    investmentKey: string,
    investmentName: string,
    signedAmount: number,
    title: string,
    type: 'INVESTMENT_PURCHASE' | 'INVESTMENT_SALE',
  ) {
    const reference = `TRF-${sequence}`;
    const balanceAfter = await this.totalBalance(accountId, session);
    const stamp = todayStamp();
    const mask = cashMask(accountId);
    const [created] = await this.transactions.create(
      [
        {
          accountId,
          clientId: accountId,
          reference,
          transactionId: reference,
          title,
          account: `Cash · ${mask}`,
          investment: investmentName,
          dateLabel: stamp.dateLabel,
          sortKey: stamp.sortKey,
          status: 'Completed',
          type,
          amount: signedAmount,
          balanceAfter,
          method: 'Cash transfer',
          icon: 'chart',
          recent: true,
          deposit: false,
          funding: true,
          applied: true,
          currency: 'GBP',
          relatedInvestmentId: investmentKey,
          createdBy: accountId,
        },
      ],
      { session },
    );
    const fresh = await this.account(accountId, session);
    await this.recordAudit(
      accountId,
      'TRANSACTION_CREATED',
      reference,
      null,
      {
        amount: signedAmount,
        type,
        status: 'COMPLETED',
        investment: investmentName,
      },
      `${title} ${reference}`,
      session,
    );
    return {
      status: 'Completed',
      reference,
      amount: Math.abs(signedAmount),
      method: 'Cash transfer',
      account: `Cash · ${mask}`,
      cashAfter: fresh.availableCash,
      transaction: this.presentTransaction(created.toObject()),
    };
  }

  private async totalBalance(
    accountId: string,
    session?: ClientSession,
  ): Promise<number> {
    const account = await this.account(accountId, session);
    const investments = await this.investments
      .find({ accountId })
      .select('currentValue profit')
      .session(session ?? null)
      .lean();
    return summarise(account.availableCash, investments).currentBalance;
  }

  private async account(accountId: string, session?: ClientSession) {
    const record = await this.accounts
      .findOne({ accountId })
      .session(session ?? null)
      .lean();
    if (!record) throw new NotFoundException('Account not found');
    return record;
  }

  private parseAmount(amount: number): number {
    const value = roundMoney(amount);
    if (!Number.isFinite(value) || value <= 0) {
      throw new BadRequestException('Enter an amount greater than zero.');
    }
    return value;
  }

  private profileSnapshot(account: Account) {
    return {
      title: account.title,
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
      homePhone: account.homePhone,
      mobilePhone: account.mobilePhone,
      countryCode: account.countryCode,
      houseNumber: account.houseNumber,
      street: account.street,
      town: account.town,
      postcode: account.postcode,
      country: account.country,
      dateOfBirth: account.dateOfBirth ?? '',
    };
  }

  private async recordAudit(
    actorId: string,
    action: string,
    entityId: string,
    previousValue: Record<string, unknown> | null,
    newValue: Record<string, unknown> | null,
    description: string,
    session?: ClientSession,
  ) {
    const doc = {
      actorId,
      action,
      entityType: action.startsWith('CLIENT') ? 'CLIENT' : 'TRANSACTION',
      entityId,
      previousValue,
      newValue,
      ipAddress: '',
      timestamp: new Date(),
      description,
    };
    if (session) await this.audits.create([doc], { session });
    else await this.audits.create(doc);
  }

  private async withTransaction<T>(
    work: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    const session = await this.connection.startSession();
    try {
      session.startTransaction();
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (error) {
      await session.abortTransaction().catch(() => undefined);
      throw error;
    } finally {
      await session.endSession();
    }
  }

  private pounds(amount: number): string {
    return `£${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private presentAccount(
    account: Account & { passwordUpdated?: boolean },
    investments: { currentValue: number; profit: number }[],
  ) {
    const displayName = [account.title, account.firstName, account.lastName]
      .filter(Boolean)
      .join(' ');
    const shortName = [account.firstName, account.lastName]
      .filter(Boolean)
      .join(' ');
    const initials =
      `${account.firstName.charAt(0)}${account.lastName.charAt(0)}`.toUpperCase();
    return {
      accountId: account.accountId,
      title: account.title,
      firstName: account.firstName,
      lastName: account.lastName,
      displayName,
      shortName,
      initials,
      email: account.email,
      homePhone: account.homePhone,
      mobilePhone: account.mobilePhone,
      countryCode: account.countryCode,
      houseNumber: account.houseNumber,
      street: account.street,
      town: account.town,
      postcode: account.postcode,
      country: account.country,
      membership: account.membership,
      accountType: account.accountType,
      baseCurrency: account.baseCurrency,
      status: account.status,
      role: roleOf(account),
      dateOfBirth: account.dateOfBirth ?? '',
      summary: summarise(account.availableCash, investments),
      passwordUpdated: Boolean(account.passwordUpdated),
      titles: TITLES,
      countries: COUNTRIES,
      currencies: CURRENCIES,
    };
  }

  private presentBanking(record: Banking) {
    return {
      bankName: record.bankName,
      accountHolder: record.accountHolder,
      accountNumberMasked: record.accountNumberMasked,
      sortCodeMasked: record.sortCodeMasked,
      currency: record.currency,
      currencies: CURRENCIES,
    };
  }

  private presentInvestment(item: Investment, portfolioTotal: number) {
    const short =
      item.key === 'trading'
        ? 'Trading'
        : item.key === 'bonds'
          ? 'Bonds'
          : item.key === 'deposits'
            ? 'Term deposit'
            : item.name;
    return {
      key: item.key,
      name: item.name,
      category: item.category,
      mask: item.mask,
      label: `${short} · ${item.mask}`,
      accountLabel: `${short} · ${item.mask}`,
      invested: item.invested,
      currentValue: item.currentValue,
      weight:
        portfolioTotal > 0 ? (item.currentValue / portfolioTotal) * 100 : 0,
      profit: item.profit,
      profitLabel: item.profitLabel,
      status: item.status,
    };
  }

  private presentTransaction(row: Transaction) {
    return {
      reference: row.reference,
      title: row.title,
      account: row.account,
      investment: row.investment,
      dateLabel: row.dateLabel,
      status:
        row.status === 'COMPLETED'
          ? 'Completed'
          : row.status === 'PENDING'
            ? 'Pending'
            : row.status === 'FAILED'
              ? 'Failed'
              : row.status === 'CANCELLED'
                ? 'Cancelled'
                : row.status === 'REVERSED'
                  ? 'Reversed'
                  : row.status,
      amount: row.amount,
      method: row.method,
      icon: row.icon,
      recent: row.recent,
      deposit: row.deposit,
      funding: row.funding,
    };
  }
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}
