import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { isEmail } from 'class-validator';
import { ClientSession, Connection, Model } from 'mongoose';
import {
  ALLOCATION_SCOPE,
  buildAllocation,
  buildPerformance,
  canonicalBucket,
  cashMask,
  holdingWeights,
  productByKey,
  roundMoney,
  summarise,
  todayStamp,
  withHoldings,
} from './figures';
import { AdminNotifyService } from '../auth/admin-notify.service';
import { AuthService } from '../auth/auth.service';
import { EmailChangeService } from '../auth/email-change.service';
import { mfaStatus } from '../auth/password-reset';
import { roleOf } from '../auth/roles';
import { pageWindow, parseDay } from './http';
import {
  isPasswordAcceptable,
  checkPassword,
  CLIENT_LEDGER_FORBIDDEN,
} from './rules';
import {
  statementFileName,
  statementPdf,
  type StatementInput,
} from './statements';
import {
  Account,
  AccountDocumentRecord,
  AuditLog,
  Banking,
  Bond,
  BondHolding,
  Investment,
  Notification,
  Stock,
  StockHolding,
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

type HoldingLine = {
  key: string;
  name: string;
  category: string;
  mask: string;
  invested: number;
  currentValue: number;
  profit: number;
  profitLabel: string;
  status: string;
};

@Injectable()
export class WealthService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly auth: AuthService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Banking.name) private readonly banking: Model<Banking>,
    @InjectModel(Investment.name)
    private readonly investments: Model<Investment>,
    @InjectModel(Bond.name) private readonly bonds: Model<Bond>,
    @InjectModel(BondHolding.name)
    private readonly bondHoldings: Model<BondHolding>,
    @InjectModel(Stock.name) private readonly stocks: Model<Stock>,
    @InjectModel(StockHolding.name)
    private readonly stockHoldings: Model<StockHolding>,
    @InjectModel(Transaction.name)
    private readonly transactions: Model<Transaction>,
    @InjectModel(AccountDocumentRecord.name)
    private readonly documents: Model<AccountDocumentRecord>,
    @InjectModel(Notification.name)
    private readonly notifications: Model<Notification>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
    private readonly emailChanges: EmailChangeService,
    private readonly alerts: AdminNotifyService,
  ) {}

  health() {
    return { ok: true, storage: 'mongodb', product: 'Citi Prime Brokerage' };
  }

  async bootstrap(accountId: string) {
    const [
      raw,
      account,
      banking,
      portfolio,
      transactions,
      documents,
      notifications,
    ] = await Promise.all([
      this.account(accountId),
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
        mfa: mfaStatus({ enrolled: Boolean(raw.mfaEnabled) }),
      },
      account,
      banking,
      portfolio,
      transactions,
      documents,
      notifications,
      kyc: {
        status: raw.kycStatus ?? 'NOT_SUBMITTED',
        submittedAt: raw.kycSubmittedAt?.toISOString() ?? '',
        decidedAt: raw.kycDecidedAt?.toISOString() ?? '',
        reason: raw.kycReason ?? '',
      },
      pendingRequests: transactions.filter((row) => row.status === 'Pending')
        .length,
    };
  }

  async getAccount(accountId: string) {
    const account = await this.account(accountId);
    const { valued } = await this.valuation(accountId);
    return this.presentAccount(account, valued);
  }

  async updateAccount(accountId: string, input: Partial<Account>, ip = '') {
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
    const requestedEmail = patch.email;
    delete patch.email;
    const before = await this.account(accountId);
    if (requestedEmail && requestedEmail !== before.email) {
      if (!isEmail(requestedEmail)) {
        throw new BadRequestException('Enter a valid email address.');
      }
    }
    if (Object.keys(patch).length > 0) {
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
        ipAddress: ip,
        timestamp: new Date(),
        description: 'Updated personal details',
      });
    }
    let emailStatus: 'unchanged' | 'verification-sent' = 'unchanged';
    if (requestedEmail && requestedEmail !== before.email) {
      const pending = await this.emailChanges.request(
        accountId,
        requestedEmail,
        ip,
      );
      emailStatus = pending.pendingEmail ? 'verification-sent' : 'unchanged';
    }
    return {
      status: 'Updated',
      reference:
        emailStatus === 'verification-sent'
          ? 'Verification email sent. Your login email is unchanged until you confirm it.'
          : 'Profile updated',
      emailStatus,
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
    const { investments, extras, valued } = await this.valuation(accountId);
    const summary = summarise(account.availableCash, valued);
    const history = await this.transactions
      .find({ accountId })
      .select('sortKey balanceAfter')
      .lean();
    const mask = cashMask(account.accountId);
    const lines = investments.map((item) =>
      this.presentInvestment(item, summary),
    );
    const bondValue = roundMoney(
      extras
        .filter((item) => item.category === 'Fixed income')
        .reduce((sum, item) => sum + item.currentValue, 0),
    );
    const stockValue = roundMoney(
      extras
        .filter((item) => item.category === 'Equities & funds')
        .reduce((sum, item) => sum + item.currentValue, 0),
    );
    for (const line of lines) {
      const added =
        line.key === 'bonds'
          ? bondValue
          : line.key === 'trading'
            ? stockValue
            : 0;
      if (!(added > 0)) continue;
      line.currentValue = roundMoney(line.currentValue + added);
      line.invested = roundMoney(line.invested + added);
      const weights = holdingWeights(
        line.currentValue,
        summary.activelyInvested,
        summary.currentBalance,
      );
      line.weight = weights.investedWeight;
      line.portfolioShare = weights.portfolioShare;
    }
    return {
      summary,
      investments: [
        ...lines,
        ...extras.map((item) => this.presentHolding(item, summary)),
      ],
      allocation: buildAllocation(account.availableCash, [
        ...investments,
        ...extras,
      ]),
      allocationScope: ALLOCATION_SCOPE,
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
    await this.assertAdministrator(accountId);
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
    await this.assertAdministrator(accountId);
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
    await this.assertAdministrator(accountId);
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
    const { valued } = await this.valuation(accountId);
    const summary = summarise(account.availableCash, valued);
    const presented = this.presentAccount(account, valued);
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

  /**
   * A real PDF built from the balances and ledger on the account. `statement`
   * is always available; any stored document slug also renders.
   */
  async statement(
    accountId: string,
    slug: string,
  ): Promise<{ filename: string; bytes: Buffer }> {
    const account = await this.account(accountId);
    const stored =
      slug === 'statement'
        ? null
        : await this.documents.findOne({ accountId, slug }).lean();
    if (slug !== 'statement' && !stored) {
      throw new NotFoundException('Document not found');
    }
    const { investments, extras, valued } = await this.valuation(accountId);
    const rows = await this.transactions
      .find({ accountId })
      .sort({ sortKey: -1, createdAt: -1 })
      .limit(200)
      .lean();
    const summary = summarise(account.availableCash, valued);
    const presented = this.presentAccount(account, valued);
    const generatedAt = new Date();
    const input: StatementInput = {
      title: stored?.title ?? 'Account statement',
      period:
        stored?.period ??
        `All recorded activity to ${todayStamp(generatedAt).sortKey}`,
      holder: presented.displayName,
      accountId,
      membership: account.membership,
      baseCurrency: account.baseCurrency,
      generatedAt,
      summary,
      holdings: [...investments, ...extras].map((item) => ({
        name: item.name,
        mask: item.mask,
        invested: item.invested,
        currentValue: item.currentValue,
        profit: item.profit,
      })),
      transactions: rows.map((row) => ({
        dateLabel: row.dateLabel,
        sortKey: row.sortKey,
        reference: row.reference,
        title: row.title,
        status: this.presentTransaction(row).status,
        amount: row.amount,
        balanceAfter: row.balanceAfter,
      })),
      disclaimer:
        'Prepared from the balances recorded on your account. These are your own records, not live market prices.',
    };
    return {
      filename: statementFileName(
        stored?.slug ?? 'statement',
        accountId,
        generatedAt,
      ),
      bytes: statementPdf(input),
    };
  }

  /** The client's own pending deposit, withdrawal, and allocation requests. */
  async listRequests(accountId: string) {
    const rows = await this.transactions
      .find({ accountId, status: 'PENDING' })
      .sort({ createdAt: -1 })
      .lean();
    return rows.map((row) => this.presentRequest(row));
  }

  /** Clients cannot open funding requests. An administrator records the movement. */
  requestFunding(): never {
    throw new ForbiddenException(CLIENT_LEDGER_FORBIDDEN);
  }

  /** Clients cannot ask for an allocation. An administrator records it. */
  requestAllocation(): never {
    throw new ForbiddenException(CLIENT_LEDGER_FORBIDDEN);
  }

  /** Clients cannot cancel a funding or allocation row. */
  cancelRequest(): never {
    throw new ForbiddenException(CLIENT_LEDGER_FORBIDDEN);
  }

  private presentRequest(row: Transaction) {
    const created = (row as Transaction & { createdAt?: Date }).createdAt;
    return {
      reference: row.reference,
      type: row.type,
      title: row.title,
      amount: Math.abs(row.amount),
      direction: row.amount < 0 ? 'out' : 'in',
      investment: row.investment,
      relatedInvestmentId: row.relatedInvestmentId ?? '',
      status: this.presentTransaction(row).status,
      note: row.description ?? '',
      requestedAt: created ? created.toISOString() : row.sortKey,
      dateLabel: row.dateLabel,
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
    ip = '',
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
    await this.audits.create({
      actorId: accountId,
      action: 'PASSWORD_CHANGED',
      entityType: 'CLIENT',
      entityId: accountId,
      previousValue: null,
      newValue: { accountId },
      ipAddress: ip,
      timestamp: new Date(),
      description:
        'Password changed. Every other session for this account was signed out.',
    });
    await this.alerts.notify({
      key: `password-${accountId}-${Date.now()}`,
      title: 'Password changed',
      body: `Account ${accountId} changed their password. Other sessions were signed out.`,
      href: '/admin/clients',
    });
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
    const { valued } = await this.valuation(accountId, session);
    return summarise(account.availableCash, valued).currentBalance;
  }

  /** Book investments plus named bond and stock holdings. */
  private async valuation(accountId: string, session?: ClientSession) {
    const investmentsQuery = this.investments.find({ accountId });
    const bondQuery = this.bondHoldings.find({ accountId });
    const stockQuery = this.stockHoldings.find({ accountId });
    if (session) {
      investmentsQuery.session(session);
      bondQuery.session(session);
      stockQuery.session(session);
    }
    const [investments, bondRows, stockRows] = await Promise.all([
      investmentsQuery.lean(),
      bondQuery.lean(),
      stockQuery.lean(),
    ]);
    const bondIds = [...new Set(bondRows.map((row) => row.bondId))];
    const stockIds = [...new Set(stockRows.map((row) => row.stockId))];
    const [bondDocs, stockDocs] = await Promise.all([
      bondIds.length
        ? this.bonds.find({ bondId: { $in: bondIds } }).lean()
        : [],
      stockIds.length
        ? this.stocks.find({ stockId: { $in: stockIds } }).lean()
        : [],
    ]);
    const bondById = new Map(bondDocs.map((row) => [row.bondId, row]));
    const stockById = new Map(stockDocs.map((row) => [row.stockId, row]));
    const extras: HoldingLine[] = [
      ...bondRows.flatMap((row) => {
        const bond = bondById.get(row.bondId);
        if (!bond || !(row.amount > 0)) return [];
        return [
          {
            key: row.bondId,
            name: bond.name,
            category: 'Fixed income',
            mask: bond.code,
            invested: row.amount,
            currentValue: row.amount,
            profit: 0,
            profitLabel: 'Recorded change',
            status: row.status,
          },
        ];
      }),
      ...stockRows.flatMap((row) => {
        const stock = stockById.get(row.stockId);
        if (!stock || !(row.amount > 0)) return [];
        return [
          {
            key: row.stockId,
            name: stock.companyName,
            category: 'Equities & funds',
            mask: stock.symbol,
            invested: row.amount,
            currentValue: row.amount,
            profit: 0,
            profitLabel: 'Recorded change',
            status: row.status,
          },
        ];
      }),
    ];
    return {
      investments,
      extras,
      valued: withHoldings(investments, [
        ...bondRows.map((row) => ({
          amount: bondById.has(row.bondId) ? row.amount : 0,
        })),
        ...stockRows.map((row) => ({
          amount: stockById.has(row.stockId) ? row.amount : 0,
        })),
      ]),
    };
  }

  private presentHolding(
    item: HoldingLine,
    summary: { activelyInvested: number; currentBalance: number },
  ) {
    const bucket = canonicalBucket(item);
    const weights = holdingWeights(
      item.currentValue,
      summary.activelyInvested,
      summary.currentBalance,
    );
    return {
      key: item.key,
      name: item.name,
      category: item.category,
      bucket: bucket.key,
      bucketLabel: bucket.label,
      mask: item.mask,
      label: `${item.name} · ${item.mask}`,
      accountLabel: `${item.name} · ${item.mask}`,
      invested: item.invested,
      currentValue: item.currentValue,
      weight: weights.investedWeight,
      portfolioShare: weights.portfolioShare,
      profit: item.profit,
      profitLabel: item.profitLabel,
      status: item.status,
    };
  }

  private async assertAdministrator(accountId: string) {
    const account = await this.accounts
      .findOne({ accountId })
      .select('role')
      .lean();
    if (!account) throw new NotFoundException('Account not found');
    if (roleOf(account) !== 'ADMIN') {
      throw new ForbiddenException(CLIENT_LEDGER_FORBIDDEN);
    }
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
      pendingEmail: account.pendingEmail ?? '',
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

  private presentInvestment(
    item: Investment,
    summary: { activelyInvested: number; currentBalance: number },
  ) {
    const bucket = canonicalBucket(item);
    const short =
      bucket.key === 'trading'
        ? 'Trading'
        : bucket.key === 'bonds'
          ? 'Bonds'
          : bucket.key === 'deposits'
            ? 'Term deposit'
            : item.name;
    const weights = holdingWeights(
      item.currentValue,
      summary.activelyInvested,
      summary.currentBalance,
    );
    return {
      key: item.key,
      name: item.name,
      category: item.category,
      bucket: bucket.key,
      bucketLabel: bucket.label,
      mask: item.mask,
      label: `${short} · ${item.mask}`,
      accountLabel: `${short} · ${item.mask}`,
      invested: item.invested,
      currentValue: item.currentValue,
      weight: weights.investedWeight,
      portfolioShare: weights.portfolioShare,
      profit: item.profit,
      profitLabel: item.profitLabel,
      status: item.status,
    };
  }

  private presentTransaction(row: Transaction) {
    const investment =
      row.type === 'BOND_PURCHASE' || row.type === 'BOND_MATURITY'
        ? 'Bond investments'
        : (row.type === 'INVESTMENT_PURCHASE' ||
              row.type === 'INVESTMENT_SALE') &&
            row.relatedStockId
          ? 'Trading account'
          : row.investment;
    return {
      reference: row.reference,
      title: row.title,
      account: row.account,
      investment,
      dateLabel: row.dateLabel,
      status:
        row.status === 'COMPLETED'
          ? 'Completed'
          : row.status === 'PENDING'
            ? 'Pending'
            : row.status === 'DRAFT'
              ? 'Draft'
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
