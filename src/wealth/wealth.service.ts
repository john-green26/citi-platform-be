import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { getStorageMode } from '../database/database.module';
import { isPasswordAcceptable } from './rules';
import {
  Account,
  AccountDocumentRecord,
  Banking,
  Investment,
  Notification,
  Transaction,
} from './schemas';
import {
  ACCOUNT_ID,
  allocationSeed,
  bankingSeed,
  documentSeed,
  fundedAccount,
  investmentSeed,
  notificationSeed,
  performanceSeed,
  transactionSeed,
} from './seed-data';

const TITLES = ['Mr', 'Ms', 'Mrs', 'Dr'];
const COUNTRIES = ['United Kingdom', 'United Arab Emirates', 'India'];
const CURRENCIES = ['GBP · British pound', 'EUR · Euro', 'USD · US dollar'];

function formatToday(): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date());
}

@Injectable()
export class WealthService implements OnModuleInit {
  constructor(
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Banking.name) private readonly banking: Model<Banking>,
    @InjectModel(Investment.name) private readonly investments: Model<Investment>,
    @InjectModel(Transaction.name) private readonly transactions: Model<Transaction>,
    @InjectModel(AccountDocumentRecord.name)
    private readonly documents: Model<AccountDocumentRecord>,
    @InjectModel(Notification.name) private readonly notifications: Model<Notification>,
  ) {}

  async onModuleInit(): Promise<void> {
    if ((await this.accounts.countDocuments()) > 0) return;
    await this.accounts.create(fundedAccount);
    await this.banking.create(bankingSeed);
    await this.investments.insertMany(investmentSeed);
    await this.transactions.insertMany(transactionSeed);
    await this.documents.insertMany(documentSeed);
    await this.notifications.insertMany(notificationSeed);
  }

  health() {
    return { ok: true, storage: getStorageMode(), product: 'Citi Prime Brokerage' };
  }

  private async account() {
    const record = await this.accounts.findOne({ accountId: ACCOUNT_ID }).lean();
    if (!record) throw new NotFoundException('Account not found');
    return record;
  }

  async session() {
    const account = await this.account();
    return { signedIn: account.signedIn, passwordUpdated: account.passwordUpdated };
  }

  async logout() {
    await this.accounts.updateOne({ accountId: ACCOUNT_ID }, { signedIn: false });
    return { signedIn: false };
  }

  async resume() {
    await this.accounts.updateOne({ accountId: ACCOUNT_ID }, { signedIn: true });
    return { signedIn: true };
  }

  async getAccount() {
    const account = await this.account();
    return this.presentAccount(account);
  }

  async updateAccount(input: Partial<Account>) {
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
    ] as const;
    for (const field of fields) {
      const value = input[field];
      if (typeof value === 'string' && value.trim()) patch[field] = value.trim();
    }
    if (patch.title && !TITLES.includes(patch.title)) {
      throw new BadRequestException('Choose a title from the list.');
    }
    if (patch.country && !COUNTRIES.includes(patch.country)) {
      throw new BadRequestException('Choose a country from the list.');
    }
    await this.accounts.updateOne({ accountId: ACCOUNT_ID }, patch);
    return {
      status: 'Updated',
      reference: 'Profile updated',
      account: await this.getAccount(),
    };
  }

  async getBanking() {
    const record = await this.banking.findOne({ accountId: ACCOUNT_ID }).lean();
    if (!record) throw new NotFoundException('Banking details not found');
    return this.presentBanking(record);
  }

  async updateBanking(input: Partial<Banking>) {
    const patch: Record<string, string> = {};
    for (const field of ['bankName', 'accountHolder', 'accountNumberMasked', 'sortCodeMasked', 'currency'] as const) {
      const value = input[field];
      if (typeof value === 'string' && value.trim()) patch[field] = value.trim();
    }
    if (patch.currency && !CURRENCIES.includes(patch.currency)) {
      throw new BadRequestException('Choose an account currency from the list.');
    }
    await this.banking.updateOne({ accountId: ACCOUNT_ID }, patch);
    return {
      status: 'Updated',
      reference: 'Bank account updated',
      banking: await this.getBanking(),
    };
  }

  async portfolio(scenario: string) {
    if (scenario === 'empty') return this.emptyPortfolio();
    const account = await this.account();
    const investments = await this.investments.find().lean();
    return {
      summary: this.summary(account),
      investments: investments.map((item) => this.presentInvestment(item)),
      allocation: allocationSeed,
      performance: performanceSeed,
      cashAccount: {
        label: 'Cash account · GBP · •••• 1052',
        mask: '•••• 1052',
        availableCash: account.availableCash,
      },
    };
  }

  async listTransactions(scope?: string) {
    const query =
      scope === 'recent'
        ? { recent: true }
        : scope === 'deposits'
          ? { deposit: true }
          : scope === 'funding'
            ? { funding: true }
            : {};
    const rows = await this.transactions.find(query).sort({ sortKey: -1, title: 1 }).lean();
    return rows.map((row) => this.presentTransaction(row));
  }

  async getTransaction(reference: string) {
    const row = await this.transactions.findOne({ reference }).lean();
    if (!row) throw new NotFoundException('Transaction not found');
    return this.presentTransaction(row);
  }

  async createDeposit(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Enter an amount greater than zero.');
    }
    const account = await this.account();
    const reference = `DEP-${account.nextDepositRef}`;
    await this.accounts.updateOne({ accountId: ACCOUNT_ID }, { $inc: { nextDepositRef: 1 } });
    const created = await this.transactions.create({
      reference,
      title: 'Deposit request',
      account: 'Cash account',
      investment: 'Cash account',
      dateLabel: formatToday(),
      sortKey: new Date().toISOString().slice(0, 10),
      status: 'Awaiting review',
      amount,
      method: 'Bank transfer',
      icon: 'bank',
      recent: true,
      deposit: false,
      funding: true,
    });
    return {
      status: 'Awaiting review',
      reference,
      amount,
      method: 'Bank transfer',
      account: 'Cash · •••• 1052',
      cashAfter: account.availableCash + amount,
      transaction: this.presentTransaction(created.toObject()),
    };
  }

  async createWithdrawal(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Enter an amount greater than zero.');
    }
    const account = await this.account();
    if (amount > account.availableCash) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_CASH',
        message: `You have £${account.availableCash.toLocaleString('en-GB', { minimumFractionDigits: 2 })} available. Choose a lower amount or use your full balance.`,
        availableCash: account.availableCash,
      });
    }
    const reference = `WDR-${account.nextWithdrawalRef}`;
    await this.accounts.updateOne({ accountId: ACCOUNT_ID }, { $inc: { nextWithdrawalRef: 1 } });
    const banking = await this.getBanking();
    const created = await this.transactions.create({
      reference,
      title: 'Withdrawal request',
      account: 'Cash account',
      investment: 'Cash account',
      dateLabel: formatToday(),
      sortKey: new Date().toISOString().slice(0, 10),
      status: 'Awaiting review',
      amount: -amount,
      method: `Bank account ${banking.accountNumberMasked}`,
      icon: 'up',
      recent: true,
      deposit: false,
      funding: true,
    });
    await this.notifications.create({
      key: `withdrawal-${reference}`,
      title: 'Withdrawal in review',
      body: 'Your account manager is reviewing your request.',
      read: false,
      href: '/funding',
    });
    return {
      status: 'Awaiting review',
      reference,
      amount,
      method: `Bank account ${banking.accountNumberMasked}`,
      account: 'Cash · •••• 1052',
      destination: `Linked bank · ${banking.accountNumberMasked}`,
      cashAfter: account.availableCash - amount,
      transaction: this.presentTransaction(created.toObject()),
    };
  }

  async listDocuments() {
    const rows = await this.documents.find().lean();
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle,
      category: row.category,
    }));
  }

  async getDocument(slug: string) {
    const row = await this.documents.findOne({ slug }).lean();
    if (!row) throw new NotFoundException('Document not found');
    const account = await this.account();
    return {
      slug: row.slug,
      eyebrow: 'SAMPLE DOCUMENT',
      title: row.title,
      period: row.period,
      holderLabel: 'Account holder',
      holder: row.holder,
      membershipLabel: 'Membership',
      membership: row.membership,
      currentBalance: account.currentBalance,
      activelyInvested: account.activelyInvested,
      growthToDate: account.growthToDate,
      disclaimer: 'Illustrative preview only; this is not an account statement.',
    };
  }

  async listNotifications() {
    const rows = await this.notifications.find().sort({ read: 1 }).lean();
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

  async markNotificationsRead() {
    await this.notifications.updateMany({}, { read: true });
    return this.listNotifications();
  }

  async setPassword(password: string, confirm: string) {
    if (!isPasswordAcceptable({
      length: password.length >= 8,
      upper: /[A-Z]/.test(password),
      lower: /[a-z]/.test(password),
      numberOrSymbol: /[0-9]|[^A-Za-z0-9]/.test(password),
      matches: password === confirm,
    })) {
      throw new BadRequestException('Your password should include 8+ characters, an uppercase letter, a lowercase letter, and a number or symbol.');
    }
    await this.accounts.updateOne({ accountId: ACCOUNT_ID }, { passwordUpdated: true });
    return {
      status: 'Updated',
      reference: 'Security updated',
      stored: false,
      note: 'Design concept · No credentials are collected',
    };
  }

  async bootstrap(scenario = 'funded') {
    const [session, account, banking, portfolio, transactions, documents, notifications] = await Promise.all([
      this.session(),
      this.getAccount(),
      this.getBanking(),
      this.portfolio(scenario),
      scenario === 'empty' ? Promise.resolve([]) : this.listTransactions(),
      this.listDocuments(),
      this.listNotifications(),
    ]);
    return { session, account, banking, portfolio, transactions, documents, notifications };
  }

  private presentAccount(account: Account) {
    return {
      accountId: account.accountId,
      title: account.title,
      firstName: account.firstName,
      lastName: account.lastName,
      displayName: `${account.title} ${account.firstName} ${account.lastName}`,
      shortName: `${account.firstName} ${account.lastName}`,
      initials: `${account.firstName.charAt(0)}${account.lastName.charAt(0)}`,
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
      summary: this.summary(account),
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

  private summary(account: Account) {
    return {
      currentBalance: account.currentBalance,
      activelyInvested: account.activelyInvested,
      growthToDate: account.growthToDate,
      projectedReturns: account.projectedReturns,
      availableCash: account.availableCash,
    };
  }

  private presentInvestment(item: Investment) {
    return {
      key: item.key,
      name: item.name,
      category: item.category,
      mask: item.mask,
      label: `${item.name.replace(' account', '').replace(' investments', '')} · ${item.mask}`.replace('Term deposit account', 'Term deposit'),
      accountLabel:
        item.key === 'trading'
          ? `Trading · ${item.mask}`
          : item.key === 'bonds'
            ? `Bonds · ${item.mask}`
            : `Term deposit · ${item.mask}`,
      invested: item.invested,
      currentValue: item.currentValue,
      weight: item.weight,
      profit: item.profit,
      profitLabel: item.profitLabel,
      illustrative: item.illustrative,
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
      status: row.status,
      amount: row.amount,
      method: row.method,
      icon: row.icon,
      recent: row.recent,
      deposit: row.deposit,
      funding: row.funding,
    };
  }

  private emptyPortfolio() {
    return {
      summary: {
        currentBalance: 0,
        activelyInvested: 0,
        growthToDate: 0,
        projectedReturns: 0,
        availableCash: 0,
      },
      investments: investmentSeed.map((item) =>
        this.presentInvestment({
          ...item,
          invested: 0,
          currentValue: 0,
          profit: 0,
          illustrative: 0,
          weight: 0,
        } as Investment),
      ),
      allocation: [],
      performance: { '1M': [], '6M': [], YTD: [] },
      cashAccount: {
        label: 'Cash account · GBP · •••• 1052',
        mask: '•••• 1052',
        availableCash: 0,
      },
    };
  }
}
