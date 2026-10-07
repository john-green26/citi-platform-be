import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, type QueryFilter } from 'mongoose';
import { AdminNotifyService } from '../auth/admin-notify.service';
import { AuthService } from '../auth/auth.service';
import { roleOf } from '../auth/roles';
import { KycService } from './kyc.service';
import {
  cashMask,
  holdingWeights,
  productMask,
  PRODUCTS,
  roundMoney,
  summarise,
  todayStamp,
  withHoldings,
} from './figures';
import { conflictFromDuplicate, pageWindow, parseDay, textField } from './http';
import { penceToPounds } from './money';
import {
  assignmentBlockReason,
  canTransitionBond,
  canTransitionStatus,
  canTransitionStock,
  isLedgerApplied,
  suspensionBlockReason,
  type TransactionType,
} from './rules';
import {
  Account,
  AuditLog,
  Bond,
  BondHolding,
  Investment,
  Stock,
  StockHolding,
  Transaction,
} from './schemas';
import type {
  CreateBondDto,
  CreateClientDto,
  CreateInvestmentDto,
  CreateStockDto,
  CreateTransactionDto,
  ListQueryDto,
  UpdateBondDto,
  UpdateClientDto,
  UpdateInvestmentDto,
  UpdateStockDto,
  UpdateTransactionDto,
} from './admin.dto';

type Effect = {
  cash: number;
  investmentKey?: string;
  investmentDelta?: number;
  bondId?: string;
  bondUnits?: number;
  bondAmount?: number;
  stockId?: string;
  stockUnits?: number;
  stockAmount?: number;
};

const BOOK_ADJUSTMENT = 'Book adjustment';

const TITLES: Record<string, string> = {
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdrawal',
  INVESTMENT_PURCHASE: 'Investment purchase',
  INVESTMENT_SALE: 'Investment sale',
  BOND_PURCHASE: 'Bond purchase',
  BOND_MATURITY: 'Bond maturity',
  DIVIDEND: 'Dividend',
  INTEREST: 'Interest',
  FEE: 'Fee',
  REFUND: 'Refund',
  ADJUSTMENT: 'Adjustment',
};

@Injectable()
export class AdminService implements OnModuleInit {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly auth: AuthService,
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Investment.name)
    private readonly investments: Model<Investment>,
    @InjectModel(Transaction.name)
    private readonly transactions: Model<Transaction>,
    @InjectModel(Bond.name) private readonly bonds: Model<Bond>,
    @InjectModel(BondHolding.name)
    private readonly bondHoldings: Model<BondHolding>,
    @InjectModel(Stock.name) private readonly stocks: Model<Stock>,
    @InjectModel(StockHolding.name)
    private readonly stockHoldings: Model<StockHolding>,
    @InjectModel(AuditLog.name) private readonly audits: Model<AuditLog>,
    private readonly kyc: KycService,
    private readonly alerts: AdminNotifyService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.repairUnappliedBondPurchases();
  }

  createClient(actorId: string, dto: CreateClientDto, ip: string) {
    return this.auth.createClient({
      name: dto.name,
      email: dto.email,
      temporaryPassword: dto.temporaryPassword,
      actorId,
      ip,
    });
  }

  async summary() {
    const clientFilter = { role: { $ne: 'ADMIN' } } as QueryFilter<Account>;
    const [
      totalClients,
      cashRows,
      investedRows,
      bondRows,
      stockRows,
      totalInvestments,
      totalTransactions,
      pendingTransactions,
      activeBonds,
      activeStocks,
      recentTransactions,
      recentClients,
      recentInvestments,
      pendingActions,
    ] = await Promise.all([
      this.accounts.countDocuments(clientFilter),
      this.accounts.aggregate<{ cash: number }>([
        { $match: clientFilter },
        { $group: { _id: null, cash: { $sum: '$availableCash' } } },
      ]),
      this.investments.aggregate<{ value: number }>([
        { $group: { _id: null, value: { $sum: '$currentValue' } } },
      ]),
      this.bondHoldings.aggregate<{ value: number }>([
        { $group: { _id: null, value: { $sum: '$amount' } } },
      ]),
      this.stockHoldings.aggregate<{ value: number }>([
        { $group: { _id: null, value: { $sum: '$amount' } } },
      ]),
      this.investments.countDocuments(),
      this.transactions.countDocuments(),
      this.transactions.countDocuments({ status: 'PENDING' }),
      this.bonds.countDocuments({ status: 'ACTIVE' }),
      this.stocks.countDocuments({ status: 'ACTIVE' }),
      this.transactions.find().sort({ createdAt: -1 }).limit(5).lean(),
      this.accounts.find(clientFilter).sort({ _id: -1 }).limit(5).lean(),
      this.investments.find().sort({ _id: -1 }).limit(5).lean(),
      this.transactions
        .find({ status: 'PENDING' })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);
    const availableCash = roundMoney(penceToPounds(cashRows[0]?.cash ?? 0));
    const activelyInvested = roundMoney(
      penceToPounds(investedRows[0]?.value ?? 0) +
        penceToPounds(bondRows[0]?.value ?? 0) +
        penceToPounds(stockRows[0]?.value ?? 0),
    );
    const names = await this.clientNames([
      ...recentTransactions.map((row) => row.accountId),
      ...pendingActions.map((row) => row.accountId),
    ]);
    return {
      totalClients,
      totalAssets: roundMoney(availableCash + activelyInvested),
      totalInvestments,
      totalTransactions,
      pendingTransactions,
      activeBonds,
      activeStocks,
      portfolioSummary: {
        availableCash,
        activelyInvested,
        currentBalance: roundMoney(availableCash + activelyInvested),
      },
      recentTransactions: recentTransactions.map((row) =>
        this.presentTransaction(row, names),
      ),
      recentClients: recentClients.map((row) => this.presentClient(row, [])),
      recentInvestments: recentInvestments.map((row) =>
        this.presentInvestment(row),
      ),
      pendingActions: pendingActions.map((row) =>
        this.presentTransaction(row, names),
      ),
      activity: await this.activity(),
    };
  }

  async reports() {
    const [summary, grouped, audits] = await Promise.all([
      this.summary(),
      this.transactions.aggregate<{
        _id: string;
        count: number;
        amount: number;
      }>([
        {
          $group: {
            _id: { $ifNull: ['$type', 'LEGACY'] },
            count: { $sum: 1 },
            amount: { $sum: '$amount' },
          },
        },
      ]),
      this.listAudits({ limit: '8' }),
    ]);
    return {
      ...summary,
      byType: grouped.map((row) => ({
        type: row._id || 'LEGACY',
        count: row.count,
        amount: roundMoney(penceToPounds(row.amount)),
      })),
      audits: audits.items,
    };
  }

  async settings(accountId: string) {
    const account = await this.accounts.findOne({ accountId }).lean();
    if (!account) throw new NotFoundException('Account not found');
    const investments = await this.investments
      .find({ accountId })
      .select('currentValue profit')
      .lean();
    const assets = await this.assetHoldings(accountId);
    return this.presentClient(
      account,
      withHoldings(investments, assets.amounts),
    );
  }

  async setClientStatus(
    actorId: string,
    accountId: string,
    status: UpdateClientDto['status'],
    ip: string,
  ) {
    const updated = await this.withTransaction(async (session) => {
      const account = await this.accounts
        .findOne({ accountId })
        .session(session);
      if (!account) throw new NotFoundException('Account not found');
      if (roleOf(account) === 'ADMIN' && status !== 'Active') {
        await this.touchAdminLock(session);
        const activeAdmins = await this.accounts
          .countDocuments({ role: 'ADMIN', status: 'Active' })
          .session(session);
        const reason = suspensionBlockReason({
          actorId,
          targetId: account.accountId,
          targetIsAdmin: true,
          targetStatus: account.status,
          nextStatus: status,
          activeAdminCount: activeAdmins,
        });
        if (reason) throw new UnprocessableEntityException(reason);
      }
      const previous = account.status;
      if (previous !== status) {
        account.status = status;
        await account.save({ session });
        await this.writeAudit(session, {
          actorId,
          action: 'STATUS_CHANGED',
          entityType: 'CLIENT',
          entityId: accountId,
          previousValue: { status: previous },
          newValue: { status },
          ip,
          description: `Set account ${accountId} to ${status}`,
        });
      }
      const investments = await this.investments
        .find({ accountId })
        .select('currentValue profit')
        .session(session)
        .lean();
      return {
        body: this.presentClient(account.toObject(), investments),
        revoke: previous !== status && status !== 'Active',
      };
    });
    if (updated.revoke) await this.auth.revokeSessions(accountId);
    return updated.body;
  }

  async listAdministrators() {
    const rows = await this.accounts
      .find({ role: 'ADMIN' })
      .sort({ accountId: 1 })
      .select('accountId title firstName lastName email role status')
      .lean();
    return rows.map((row) => this.presentAdministrator(row));
  }

  async setAdministratorPassword(
    actorId: string,
    targetId: string,
    password: string,
    currentPassword: string,
    ip: string,
  ) {
    return this.auth.replaceAdministratorPassword({
      actorId,
      targetId,
      password,
      currentPassword,
      ip,
    });
  }

  async listClients(query: ListQueryDto) {
    query = this.filters(query);
    const { page, pageSize, skip } = paging(query.page, query.limit);
    const filter: QueryFilter<Account> = { role: { $ne: 'ADMIN' } };
    if (query.status) filter.status = query.status;
    if (query.q?.trim()) {
      const pattern = new RegExp(escapeRegex(query.q.trim()), 'i');
      filter.$or = [
        { firstName: pattern },
        { lastName: pattern },
        { email: pattern },
        { accountId: pattern },
      ];
    }
    const [rows, total] = await Promise.all([
      this.accounts
        .find(filter)
        .sort({ _id: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      this.accounts.countDocuments(filter),
    ]);
    return {
      items: rows.map((row) => this.presentClient(row, [])),
      page,
      pageSize,
      total,
    };
  }

  /** 404 unless the id is a client account. Used before client-scoped reads. */
  async getClientAccount(accountId: string) {
    return this.requireClient(accountId);
  }

  async getClient(accountId: string) {
    const account = await this.requireClient(accountId);
    const investments = await this.investments.find({ accountId }).lean();
    const assets = await this.assetHoldings(accountId);
    const [transactions, kyc] = await Promise.all([
      this.transactions
        .find({ accountId })
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      this.kyc.overview(accountId),
    ]);
    const names = await this.clientNames([accountId]);
    return {
      client: this.presentClient(
        account,
        withHoldings(investments, assets.amounts),
      ),
      investments: [
        ...investments.map((row) => this.presentInvestment(row)),
        ...assets.presented,
      ],
      transactions: transactions.map((row) =>
        this.presentTransaction(row, names),
      ),
      bonds: assets.bondRows.map((row) => this.presentBondHolding(row)),
      stocks: assets.stockRows.map((row) => this.presentStockHolding(row)),
      kyc,
      submissions: kyc.documents.map((row) => ({
        slug: row.documentId,
        title: row.kindLabel,
        subtitle: `${row.fileName} · ${row.status}`,
        category: 'Verification',
        period: row.uploadedAt,
        status: row.status,
        href: row.href,
      })),
    };
  }

  async listTransactions(query: ListQueryDto, actor?: Account) {
    query = this.filters(query);
    const admin = !actor || roleOf(actor) === 'ADMIN';
    const { page, pageSize, skip } = ledgerWindow(query);
    const filter: QueryFilter<Transaction> = {};
    if (!admin) filter.accountId = actor?.accountId;
    else if (query.clientId) filter.accountId = query.clientId;
    if (query.status === 'COMPLETED')
      filter.status = { $in: ['COMPLETED', 'Completed'] };
    else if (query.status) filter.status = query.status;
    if (query.type) filter.type = query.type;
    if (query.q?.trim()) {
      const pattern = new RegExp(escapeRegex(query.q.trim()), 'i');
      filter.$or = [
        { reference: pattern },
        { title: pattern },
        { description: pattern },
        { accountId: pattern },
      ];
    }
    const [rows, total] = await Promise.all([
      this.transactions
        .find(filter)
        .sort({ createdAt: -1, sortKey: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      this.transactions.countDocuments(filter),
    ]);
    const names = await this.clientNames(rows.map((row) => row.accountId));
    return {
      items: rows.map((row) => this.presentTransaction(row, names)),
      page,
      pageSize,
      total,
    };
  }

  async getTransaction(reference: string, actor: Account, clientId?: string) {
    const ownerId = textField(clientId, 40);
    const rows = await this.transactions
      .find(
        roleOf(actor) === 'ADMIN'
          ? this.transactionFilter(reference, ownerId)
          : { reference, accountId: actor.accountId },
      )
      .limit(2)
      .lean();
    const row = this.singleTransaction(rows);
    const names = await this.clientNames([row.accountId]);
    return this.presentTransaction(row, names);
  }

  async createTransaction(
    actorId: string,
    dto: CreateTransactionDto,
    ip: string,
  ) {
    return this.withTransaction(async (session) => {
      const client = await this.requireClient(dto.clientId, session);
      const before = client.availableCash;
      const status = dto.status ?? 'PENDING';
      const effect = await this.planEffect(
        session,
        client.accountId,
        dto,
        false,
      );
      if (status === 'COMPLETED') {
        await this.assertCanAssign(client);
        await this.applyEffect(session, client.accountId, effect, actorId);
      }
      const reference = await this.nextReference(
        session,
        client.accountId,
        dto.type,
      );
      const balanceAfter = await this.balanceOf(session, client.accountId);
      const fresh = await this.accounts
        .findOne({ accountId: client.accountId })
        .session(session)
        .lean();
      const stamp = todayStamp();
      const mask = cashMask(client.accountId);
      const signed = roundMoney(effect.cash);
      const [created] = await this.transactions.create(
        [
          {
            accountId: client.accountId,
            clientId: client.accountId,
            reference,
            transactionId: reference,
            title: TITLES[dto.type] ?? dto.type,
            account: `Cash · ${mask}`,
            investment:
              dto.investmentId || dto.bondId || dto.stockId || 'Cash account',
            dateLabel: stamp.dateLabel,
            sortKey: stamp.sortKey,
            status,
            amount: signed,
            balanceAfter,
            method: 'Administrator',
            icon: signed < 0 ? 'up' : dto.type === 'DEPOSIT' ? 'bank' : 'chart',
            recent: true,
            deposit: signed > 0 && dto.type !== 'FEE',
            funding: true,
            type: dto.type,
            currency: 'GBP',
            description: dto.description?.trim() ?? '',
            notes: dto.notes?.trim() ?? '',
            createdBy: actorId,
            updatedBy: actorId,
            relatedInvestmentId: effect.investmentKey ?? dto.investmentId ?? '',
            relatedBondId: effect.bondId ?? '',
            relatedStockId: effect.stockId ?? '',
            applied: status === 'COMPLETED',
            units: Math.abs(effect.bondUnits ?? effect.stockUnits ?? 0),
          },
        ],
        { session },
      );
      await this.writeAudit(session, {
        actorId,
        action: 'TRANSACTION_CREATED',
        entityType: 'TRANSACTION',
        entityId: reference,
        previousValue: { availableCash: before },
        newValue: {
          availableCash: fresh?.availableCash ?? before,
          reference,
          type: dto.type,
          amount: signed,
          status,
          clientId: client.accountId,
        },
        ip,
        description: `${TITLES[dto.type] ?? 'Transaction'} ${reference} for client ${client.accountId}`,
      });
      const names = new Map([[client.accountId, this.displayName(client)]]);
      return this.presentTransaction(created.toObject(), names);
    });
  }

  async updateTransaction(
    actorId: string,
    id: string,
    dto: UpdateTransactionDto,
    ip: string,
  ) {
    return this.withTransaction(async (session) => {
      const ownerId = textField(dto.clientId, 40);
      const matches = await this.transactions
        .find(this.transactionFilter(id, ownerId))
        .limit(2)
        .session(session);
      const row = this.singleTransaction(matches);
      const owner = await this.accounts
        .findOne({ accountId: row.accountId })
        .session(session)
        .lean();
      if (!owner) throw new NotFoundException('Account not found');
      const previous = {
        status: canonicalStatus(row.status),
        notes: row.notes ?? '',
        description: row.description ?? '',
        availableCash: owner.availableCash,
      };
      if (dto.status && dto.status !== canonicalStatus(row.status)) {
        if (!canTransitionStatus(row.status, dto.status)) {
          throw new UnprocessableEntityException(
            'That status change is not allowed.',
          );
        }
        if (dto.status === 'COMPLETED' && !row.applied) {
          await this.assertCanAssign(owner);
          await this.applyEffect(
            session,
            row.accountId,
            this.effectFromRow(row),
            actorId,
          );
          row.applied = true;
        }
        if (
          dto.status === 'REVERSED' &&
          isLedgerApplied(row.status, Boolean(row.applied))
        ) {
          await this.applyEffect(
            session,
            row.accountId,
            this.effectFromRow(row),
            actorId,
            true,
          );
          row.applied = false;
        }
        row.status = dto.status;
      }
      if (typeof dto.notes === 'string') row.notes = dto.notes.trim();
      if (typeof dto.description === 'string')
        row.description = dto.description.trim();
      row.updatedBy = actorId;
      row.balanceAfter = await this.balanceOf(session, row.accountId);
      await row.save({ session });
      const fresh = await this.accounts
        .findOne({ accountId: row.accountId })
        .session(session)
        .lean();
      await this.writeAudit(session, {
        actorId,
        action: dto.status ? 'STATUS_CHANGED' : 'TRANSACTION_UPDATED',
        entityType: 'TRANSACTION',
        entityId: row.reference,
        previousValue: previous,
        newValue: {
          status: canonicalStatus(row.status),
          notes: row.notes,
          description: row.description,
          availableCash: fresh?.availableCash ?? previous.availableCash,
        },
        ip,
        description: `Updated transaction ${row.reference}`,
      });
      const names = await this.clientNames([row.accountId]);
      return this.presentTransaction(row.toObject(), names);
    });
  }

  async listInvestments(query: ListQueryDto, actor: Account) {
    query = this.filters(query);
    const admin = roleOf(actor) === 'ADMIN';
    const { page, pageSize, skip } = ledgerWindow(query);
    const filter: QueryFilter<Investment> = {};
    if (!admin) filter.accountId = actor.accountId;
    else if (query.clientId) filter.accountId = query.clientId;
    if (query.status) filter.status = query.status;
    if (query.q?.trim()) {
      const pattern = new RegExp(escapeRegex(query.q.trim()), 'i');
      filter.$or = [
        { name: pattern },
        { key: pattern },
        { category: pattern },
        { accountId: pattern },
      ];
    }
    const [rows, total] = await Promise.all([
      this.investments
        .find(filter)
        .sort({ _id: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      this.investments.countDocuments(filter),
    ]);
    const accountId = admin ? query.clientId : actor.accountId;
    const assets =
      accountId && skip === 0 && !query.status && !query.q?.trim()
        ? await this.assetHoldings(accountId)
        : null;
    return {
      items: [
        ...rows.map((row) => this.presentInvestment(row)),
        ...(assets?.presented ?? []),
      ],
      page,
      pageSize,
      total: total + (assets?.presented.length ?? 0),
    };
  }

  async getInvestment(actor: Account, id: string) {
    const admin = roleOf(actor) === 'ADMIN';
    const row = await this.findInvestment(
      this.productLookupId(id),
      admin ? undefined : actor.accountId,
    );
    const presented = this.presentInvestment(row.toObject());
    if (row.key !== 'bonds' && row.key !== 'trading') return presented;
    return this.presentProductAccount(row.toObject(), presented);
  }

  async createInvestment(
    actorId: string,
    dto: CreateInvestmentDto,
    ip: string,
  ) {
    const investmentDate = parseDay(dto.investmentDate, 'an investment date');
    const maturityDate = parseDay(dto.maturityDate, 'a maturity date');
    this.assertDateOrder(investmentDate, maturityDate);
    const amount = roundMoney(dto.amount);
    if (!(amount >= 0)) {
      throw new UnprocessableEntityException(
        'Enter an amount of zero or more.',
      );
    }
    try {
      return await this.withTransaction(async (session) => {
        const client = await this.requireClient(dto.clientId, session);
        await this.assertCanAssign(client);
        const key = publicId('inv');
        let cashBefore = client.availableCash;
        let reference = '';
        if (amount > 0) {
          const debited = await this.accounts.findOneAndUpdate(
            {
              accountId: client.accountId,
              availableCash: { $gte: amount },
            },
            { $inc: { availableCash: -amount, nextTransferRef: 1 } },
            { session, returnDocument: 'before' },
          );
          if (!debited) {
            const message =
              'The client does not have enough available cash for this investment.';
            await this.notifyBlocked(client.accountId, message);
            const fresh = await this.accounts
              .findOne({ accountId: client.accountId })
              .select('availableCash')
              .session(session)
              .lean();
            throw new UnprocessableEntityException({
              statusCode: 422,
              code: 'INSUFFICIENT_CASH',
              message,
              availableCash: fresh?.availableCash ?? 0,
            });
          }
          cashBefore = debited.availableCash;
          reference = `TRF-${debited.nextTransferRef}`;
        }
        const [created] = await this.investments.create(
          [
            {
              accountId: client.accountId,
              clientId: client.accountId,
              key,
              investmentId: key,
              name: dto.name.trim(),
              description: dto.description?.trim() ?? '',
              category: dto.type.trim(),
              type: dto.type.trim(),
              mask: productMask(
                client.accountId,
                4000 + Math.floor(Math.random() * 5000),
              ),
              invested: amount,
              currentValue: amount,
              profit: roundMoney(dto.actualReturn ?? 0),
              profitLabel: 'Recorded change',
              status: dto.status ?? 'Active',
              units: dto.units ?? 0,
              purchasePrice: dto.purchasePrice ?? 0,
              currentPrice: dto.currentPrice ?? 0,
              investmentDate,
              maturityDate,
              expectedReturn: dto.expectedReturn ?? 0,
              actualReturn: dto.actualReturn ?? 0,
              currency: dto.currency ?? 'GBP',
              createdBy: actorId,
              updatedBy: actorId,
            },
          ],
          { session },
        );
        if (amount > 0 && reference) {
          await this.recordInvestmentPurchase(
            session,
            actorId,
            created,
            amount,
            reference,
          );
        }
        const cashAfter = await this.accounts
          .findOne({ accountId: client.accountId })
          .select('availableCash')
          .session(session)
          .lean();
        await this.writeAudit(session, {
          actorId,
          action: 'INVESTMENT_CREATED',
          entityType: 'INVESTMENT',
          entityId: key,
          previousValue: { availableCash: cashBefore },
          newValue: {
            clientId: client.accountId,
            name: created.name,
            amount,
            status: created.status,
            availableCash: cashAfter?.availableCash ?? cashBefore,
            reference,
          },
          ip,
          description: `Created investment ${created.name} for client ${client.accountId}`,
        });
        return this.presentInvestment(created.toObject());
      });
    } catch (error) {
      conflictFromDuplicate(
        error,
        'An investment with that id already exists.',
      );
    }
  }

  async updateInvestment(
    actorId: string,
    id: string,
    dto: UpdateInvestmentDto,
    ip: string,
  ) {
    return this.withTransaction(async (session) => {
      const row = await this.findInvestment(id, undefined, session);
      if (dto.clientId && dto.clientId !== row.accountId) {
        throw new UnprocessableEntityException(
          'An investment cannot be moved to another client.',
        );
      }
      const previous = this.presentInvestment(row.toObject());
      const cashBefore = await this.accounts
        .findOne({ accountId: row.accountId })
        .select('availableCash')
        .session(session)
        .lean();
      if (dto.name) row.name = dto.name.trim();
      if (typeof dto.description === 'string')
        row.description = dto.description.trim();
      if (dto.type) {
        row.type = dto.type.trim();
        row.category = dto.type.trim();
      }
      let bookDelta = 0;
      if (typeof dto.amount === 'number') {
        const amount = roundMoney(dto.amount);
        bookDelta = roundMoney(amount - row.currentValue);
        row.invested = amount;
        row.currentValue = amount;
      }
      if (typeof dto.units === 'number') row.units = dto.units;
      if (typeof dto.purchasePrice === 'number')
        row.purchasePrice = dto.purchasePrice;
      if (typeof dto.currentPrice === 'number')
        row.currentPrice = dto.currentPrice;
      if (dto.investmentDate !== undefined)
        row.investmentDate = parseDay(dto.investmentDate, 'an investment date');
      if (dto.maturityDate !== undefined)
        row.maturityDate = parseDay(dto.maturityDate, 'a maturity date');
      this.assertDateOrder(row.investmentDate, row.maturityDate);
      if (dto.status) row.status = dto.status;
      if (typeof dto.expectedReturn === 'number')
        row.expectedReturn = dto.expectedReturn;
      if (typeof dto.actualReturn === 'number') {
        row.actualReturn = dto.actualReturn;
        row.profit = roundMoney(dto.actualReturn);
      }
      if (dto.currency) row.currency = dto.currency;
      row.updatedBy = actorId;
      await row.save({ session });
      if (bookDelta !== 0) {
        await this.recordBookAdjustment(
          session,
          actorId,
          row,
          bookDelta,
          previous.amount,
        );
      }
      const next = this.presentInvestment(row.toObject());
      const cashAfter = await this.accounts
        .findOne({ accountId: row.accountId })
        .select('availableCash')
        .session(session)
        .lean();
      await this.writeAudit(session, {
        actorId,
        action: 'INVESTMENT_UPDATED',
        entityType: 'INVESTMENT',
        entityId: next.investmentId,
        previousValue: {
          ...previous,
          availableCash: cashBefore?.availableCash ?? 0,
        },
        newValue: { ...next, availableCash: cashAfter?.availableCash ?? 0 },
        ip,
        description: `Updated investment ${next.name}`,
      });
      return next;
    });
  }

  async listBonds(actor: Account, query: ListQueryDto) {
    query = this.filters(query);
    const admin = roleOf(actor) === 'ADMIN';
    const { page, pageSize, skip } = paging(query.page, query.limit);
    const filter: QueryFilter<Bond> = {};
    if (!admin) filter.status = 'ACTIVE';
    else if (query.status) filter.status = query.status;
    if (query.q?.trim()) {
      const pattern = new RegExp(escapeRegex(query.q.trim()), 'i');
      filter.$or = [{ name: pattern }, { code: pattern }, { issuer: pattern }];
    }
    const [rows, total, holdings] = await Promise.all([
      this.bonds
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      this.bonds.countDocuments(filter),
      this.bondHoldings
        .find(
          !admin
            ? { accountId: actor.accountId }
            : query.clientId
              ? { accountId: query.clientId }
              : { accountId: '__none__' },
        )
        .lean(),
    ]);
    return {
      items: rows.map((row) => this.presentBond(row)),
      holdings: holdings.map((row) => this.presentBondHolding(row)),
      page,
      pageSize,
      total,
    };
  }

  async getBond(actor: Account, bondId: string) {
    const bond = await this.bonds.findOne({ bondId }).lean();
    if (!bond) throw new NotFoundException('Bond not found');
    const admin = roleOf(actor) === 'ADMIN';
    const holding = await this.bondHoldings
      .findOne({ bondId, accountId: actor.accountId })
      .lean();
    if (!admin && bond.status !== 'ACTIVE' && !holding)
      throw new NotFoundException('Bond not found');
    return {
      bond: this.presentBond(bond),
      holding: holding ? this.presentBondHolding(holding) : null,
    };
  }

  async createBond(actorId: string, dto: CreateBondDto, ip: string) {
    const issueDate = parseDay(dto.issueDate, 'an issue date');
    const maturityDate = parseDay(dto.maturityDate, 'a maturity date');
    this.assertDateOrder(issueDate, maturityDate);
    const bondId = publicId('bond');
    try {
      const created = await this.bonds.create({
        bondId,
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
        issuer: dto.issuer?.trim() ?? '',
        description: dto.description?.trim() ?? '',
        faceValue: roundMoney(dto.faceValue),
        minimumInvestment: roundMoney(dto.minimumInvestment),
        couponRate: dto.couponRate,
        interestFrequency: dto.interestFrequency?.trim() ?? '',
        issueDate,
        maturityDate,
        currency: dto.currency ?? 'GBP',
        riskLevel: dto.riskLevel?.trim() ?? '',
        status: dto.status ?? 'DRAFT',
        totalAvailableUnits: dto.totalAvailableUnits,
        remainingUnits: dto.totalAvailableUnits,
        terms: dto.terms?.trim() ?? '',
        createdBy: actorId,
        updatedBy: actorId,
      });
      await this.writeAudit(null, {
        actorId,
        action: 'BOND_CREATED',
        entityType: 'BOND',
        entityId: bondId,
        previousValue: null,
        newValue: {
          name: created.name,
          code: created.code,
          status: created.status,
        },
        ip,
        description: `Created bond ${created.code}`,
      });
      return this.presentBond(created.toObject());
    } catch (error) {
      conflictFromDuplicate(error, 'A bond with that code already exists.');
    }
  }

  async updateBond(
    actorId: string,
    bondId: string,
    dto: UpdateBondDto,
    ip: string,
  ) {
    return this.withTransaction(async (session) => {
      const row = await this.bonds.findOne({ bondId }).session(session);
      if (!row) throw new NotFoundException('Bond not found');
      const previous = this.presentBond(row.toObject());
      if (dto.status && dto.status !== row.status) {
        if (!canTransitionBond(row.status, dto.status)) {
          throw new UnprocessableEntityException(
            'That status change is not allowed.',
          );
        }
        row.status = dto.status;
      }
      if (dto.name) row.name = dto.name.trim();
      if (dto.code) row.code = dto.code.trim().toUpperCase();
      if (typeof dto.issuer === 'string') row.issuer = dto.issuer.trim();
      if (typeof dto.description === 'string')
        row.description = dto.description.trim();
      if (typeof dto.faceValue === 'number')
        row.faceValue = roundMoney(dto.faceValue);
      if (typeof dto.minimumInvestment === 'number')
        row.minimumInvestment = roundMoney(dto.minimumInvestment);
      if (typeof dto.couponRate === 'number') row.couponRate = dto.couponRate;
      if (typeof dto.interestFrequency === 'string')
        row.interestFrequency = dto.interestFrequency.trim();
      if (dto.issueDate !== undefined)
        row.issueDate = parseDay(dto.issueDate, 'an issue date');
      if (dto.maturityDate !== undefined)
        row.maturityDate = parseDay(dto.maturityDate, 'a maturity date');
      this.assertDateOrder(row.issueDate, row.maturityDate);
      if (dto.currency) row.currency = dto.currency;
      if (typeof dto.riskLevel === 'string')
        row.riskLevel = dto.riskLevel.trim();
      if (typeof dto.totalAvailableUnits === 'number')
        row.totalAvailableUnits = dto.totalAvailableUnits;
      if (typeof dto.remainingUnits === 'number')
        row.remainingUnits = dto.remainingUnits;
      if (row.remainingUnits > row.totalAvailableUnits) {
        throw new UnprocessableEntityException(
          'Remaining units cannot exceed the units available.',
        );
      }
      const held = await this.bondHoldings
        .find({ bondId: row.bondId, status: { $ne: 'CLOSED' } })
        .select('units')
        .session(session)
        .lean();
      const sold = held.reduce((sum, item) => sum + item.units, 0);
      if (
        roundUnits(row.totalAvailableUnits - row.remainingUnits) + 0.0001 <
        sold
      ) {
        throw new UnprocessableEntityException(
          'Remaining units cannot ignore units already held by clients.',
        );
      }
      if (typeof dto.terms === 'string') row.terms = dto.terms.trim();
      row.updatedBy = actorId;
      try {
        await row.save({ session });
      } catch (error) {
        conflictFromDuplicate(error, 'A bond with that code already exists.');
      }
      const next = this.presentBond(row.toObject());
      await this.writeAudit(session, {
        actorId,
        action:
          dto.status && dto.status !== previous.status
            ? 'STATUS_CHANGED'
            : 'BOND_UPDATED',
        entityType: 'BOND',
        entityId: bondId,
        previousValue: previous,
        newValue: next,
        ip,
        description: `Updated bond ${next.code}`,
      });
      return next;
    });
  }

  async bondInvestors(bondId: string) {
    const bond = await this.bonds.findOne({ bondId }).lean();
    if (!bond) throw new NotFoundException('Bond not found');
    const holdings = await this.bondHoldings.find({ bondId }).lean();
    const names = await this.clientNames(holdings.map((row) => row.accountId));
    return {
      bond: this.presentBond(bond),
      investors: holdings.map((row) => ({
        ...this.presentBondHolding(row),
        clientName: names.get(row.accountId) ?? row.accountId,
      })),
    };
  }

  async listStocks(actor: Account, query: ListQueryDto) {
    query = this.filters(query);
    const admin = roleOf(actor) === 'ADMIN';
    const { page, pageSize, skip } = paging(query.page, query.limit);
    const filter: QueryFilter<Stock> = {};
    if (!admin) filter.status = 'ACTIVE';
    else if (query.status) filter.status = query.status;
    if (query.q?.trim()) {
      const pattern = new RegExp(escapeRegex(query.q.trim()), 'i');
      filter.$or = [
        { symbol: pattern },
        { companyName: pattern },
        { sector: pattern },
      ];
    }
    const [rows, total, holdings] = await Promise.all([
      this.stocks
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      this.stocks.countDocuments(filter),
      this.stockHoldings
        .find(
          !admin
            ? { accountId: actor.accountId }
            : query.clientId
              ? { accountId: query.clientId }
              : { accountId: '__none__' },
        )
        .lean(),
    ]);
    return {
      items: rows.map((row) => this.presentStock(row)),
      holdings: holdings.map((row) => this.presentStockHolding(row)),
      page,
      pageSize,
      total,
    };
  }

  async getStock(actor: Account, stockId: string) {
    const stock = await this.stocks.findOne({ stockId }).lean();
    if (!stock) throw new NotFoundException('Stock not found');
    const admin = roleOf(actor) === 'ADMIN';
    const holding = await this.stockHoldings
      .findOne({ stockId, accountId: actor.accountId })
      .lean();
    if (!admin && stock.status !== 'ACTIVE' && !holding)
      throw new NotFoundException('Stock not found');
    const related = admin
      ? await this.stockHoldings.find({ stockId }).lean()
      : [];
    return {
      stock: this.presentStock(stock),
      holding: holding ? this.presentStockHolding(holding) : null,
      holdings: related.map((row) => this.presentStockHolding(row)),
    };
  }

  async createStock(actorId: string, dto: CreateStockDto, ip: string) {
    const stockId = publicId('stk');
    try {
      const created = await this.stocks.create({
        stockId,
        symbol: dto.symbol.trim().toUpperCase(),
        companyName: dto.companyName.trim(),
        description: dto.description?.trim() ?? '',
        exchange: dto.exchange?.trim() ?? '',
        sector: dto.sector?.trim() ?? '',
        currentPrice: roundMoney(dto.currentPrice),
        currency: dto.currency ?? 'GBP',
        status: dto.status ?? 'ACTIVE',
        availableQuantity: dto.availableQuantity ?? 0,
        createdBy: actorId,
        updatedBy: actorId,
      });
      await this.writeAudit(null, {
        actorId,
        action: 'STOCK_CREATED',
        entityType: 'STOCK',
        entityId: stockId,
        previousValue: null,
        newValue: {
          symbol: created.symbol,
          companyName: created.companyName,
          status: created.status,
        },
        ip,
        description: `Created stock ${created.symbol}`,
      });
      return this.presentStock(created.toObject());
    } catch (error) {
      conflictFromDuplicate(error, 'A stock with that symbol already exists.');
    }
  }

  async updateStock(
    actorId: string,
    stockId: string,
    dto: UpdateStockDto,
    ip: string,
  ) {
    return this.withTransaction(async (session) => {
      const row = await this.stocks.findOne({ stockId }).session(session);
      if (!row) throw new NotFoundException('Stock not found');
      const previous = this.presentStock(row.toObject());
      if (dto.status && dto.status !== row.status) {
        if (!canTransitionStock(row.status, dto.status)) {
          throw new UnprocessableEntityException(
            'That status change is not allowed.',
          );
        }
        row.status = dto.status;
      }
      if (dto.symbol) row.symbol = dto.symbol.trim().toUpperCase();
      if (dto.companyName) row.companyName = dto.companyName.trim();
      if (typeof dto.description === 'string')
        row.description = dto.description.trim();
      if (typeof dto.exchange === 'string') row.exchange = dto.exchange.trim();
      if (typeof dto.sector === 'string') row.sector = dto.sector.trim();
      if (typeof dto.currentPrice === 'number')
        row.currentPrice = roundMoney(dto.currentPrice);
      if (dto.currency) row.currency = dto.currency;
      if (typeof dto.availableQuantity === 'number')
        row.availableQuantity = dto.availableQuantity;
      row.updatedBy = actorId;
      try {
        await row.save({ session });
      } catch (error) {
        conflictFromDuplicate(
          error,
          'A stock with that symbol already exists.',
        );
      }
      const next = this.presentStock(row.toObject());
      await this.writeAudit(session, {
        actorId,
        action:
          dto.status && dto.status !== previous.status
            ? 'STATUS_CHANGED'
            : 'STOCK_UPDATED',
        entityType: 'STOCK',
        entityId: stockId,
        previousValue: previous,
        newValue: next,
        ip,
        description: `Updated stock ${next.symbol}`,
      });
      return next;
    });
  }

  async listAudits(query: ListQueryDto) {
    query = this.filters(query);
    const { page, pageSize, skip } = paging(query.page, query.limit);
    const filter: QueryFilter<AuditLog> = {};
    if (query.type) filter.entityType = query.type;
    if (query.clientId) filter.entityId = query.clientId;
    if (query.q?.trim()) {
      const pattern = new RegExp(escapeRegex(query.q.trim()), 'i');
      filter.$or = [
        { action: pattern },
        { description: pattern },
        { entityId: pattern },
      ];
    }
    const [rows, total] = await Promise.all([
      this.audits
        .find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      this.audits.countDocuments(filter),
    ]);
    return {
      items: rows.map((row) => ({
        id: String(row._id),
        actorId: row.actorId,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        previousValue: row.previousValue,
        newValue: row.newValue,
        ipAddress: row.ipAddress,
        timestamp: row.timestamp,
        description: row.description,
      })),
      page,
      pageSize,
      total,
    };
  }

  private async planEffect(
    session: ClientSession,
    clientId: string,
    dto: CreateTransactionDto,
    reverse: boolean,
  ): Promise<Effect> {
    const amount = roundMoney(dto.amount);
    if (!(amount > 0))
      throw new UnprocessableEntityException(
        'Enter an amount greater than zero.',
      );
    if ((dto.currency ?? 'GBP') !== 'GBP') {
      throw new UnprocessableEntityException(
        'Record this amount in GBP. The account balance is held in GBP.',
      );
    }
    const type = dto.type;
    if (
      type === 'DEPOSIT' ||
      type === 'DIVIDEND' ||
      type === 'INTEREST' ||
      type === 'REFUND'
    ) {
      return { cash: amount };
    }
    if (type === 'WITHDRAWAL' || type === 'FEE') return { cash: -amount };
    if (type === 'ADJUSTMENT') {
      if (dto.direction !== 'credit' && dto.direction !== 'debit') {
        throw new UnprocessableEntityException(
          'Choose credit or debit for an adjustment.',
        );
      }
      return { cash: dto.direction === 'credit' ? amount : -amount };
    }
    if (type === 'INVESTMENT_PURCHASE' || type === 'INVESTMENT_SALE') {
      if (dto.stockId) {
        const stock = await this.stocks
          .findOne({ stockId: dto.stockId })
          .session(session);
        if (!stock) throw new NotFoundException('Stock not found');
        if (!reverse && stock.status !== 'ACTIVE') {
          throw new UnprocessableEntityException(
            'That stock is not available.',
          );
        }
        const units =
          dto.units ??
          (stock.currentPrice > 0
            ? roundUnits(amount / stock.currentPrice)
            : 0);
        if (!(units > 0))
          throw new UnprocessableEntityException('Enter the number of units.');
        const buying = type === 'INVESTMENT_PURCHASE';
        return {
          cash: buying ? -amount : amount,
          stockId: stock.stockId,
          stockUnits: buying ? units : -units,
          stockAmount: buying ? amount : -amount,
        };
      }
      if (!dto.investmentId)
        throw new UnprocessableEntityException(
          'Choose an investment or a stock.',
        );
      const investment = await this.findInvestment(
        dto.investmentId,
        clientId,
        session,
      );
      const buying = type === 'INVESTMENT_PURCHASE';
      return {
        cash: buying ? -amount : amount,
        investmentKey: investment.key,
        investmentDelta: buying ? amount : -amount,
      };
    }
    if (type === 'BOND_PURCHASE' || type === 'BOND_MATURITY') {
      if (!dto.bondId) throw new UnprocessableEntityException('Choose a bond.');
      const bond = await this.bonds
        .findOne({ bondId: dto.bondId })
        .session(session);
      if (!bond) throw new NotFoundException('Bond not found');
      if (!reverse && type === 'BOND_PURCHASE' && bond.status !== 'ACTIVE') {
        throw new UnprocessableEntityException(
          'That bond is not available to purchase.',
        );
      }
      if (
        !reverse &&
        type === 'BOND_PURCHASE' &&
        amount < bond.minimumInvestment
      ) {
        throw new UnprocessableEntityException(
          'The amount is below the minimum investment for this bond.',
        );
      }
      const units =
        dto.units ??
        (bond.faceValue > 0 ? roundUnits(amount / bond.faceValue) : 0);
      if (!(units > 0))
        throw new UnprocessableEntityException('Enter the number of units.');
      const buying = type === 'BOND_PURCHASE';
      return {
        cash: buying ? -amount : amount,
        bondId: bond.bondId,
        bondUnits: buying ? units : -units,
        bondAmount: buying ? amount : -amount,
      };
    }
    throw new UnprocessableEntityException('Choose a valid transaction type.');
  }

  private effectFromRow(row: Transaction): Effect {
    const type = (row.type || 'ADJUSTMENT') as TransactionType;
    const cash = roundMoney(row.amount);
    if (
      row.type === 'ADJUSTMENT' &&
      row.method === BOOK_ADJUSTMENT &&
      row.relatedInvestmentId
    ) {
      // `amount` is the signed cash movement. The holding moves the other way.
      return {
        cash,
        investmentKey: row.relatedInvestmentId,
        investmentDelta: roundMoney(-cash),
      };
    }
    const units = row.units ?? 0;
    if (!row.type && row.title.startsWith('Transfer ')) {
      const product = PRODUCTS.find(
        (item) => row.investment === item.name || row.title.endsWith(item.name),
      );
      if (product) {
        const into = row.title.startsWith('Transfer to');
        return {
          cash,
          investmentKey: product.key,
          investmentDelta: into ? Math.abs(cash) : -Math.abs(cash),
        };
      }
    }
    if (type === 'INVESTMENT_PURCHASE' || type === 'INVESTMENT_SALE') {
      if (row.relatedStockId) {
        const buying = type === 'INVESTMENT_PURCHASE';
        return {
          cash,
          stockId: row.relatedStockId,
          stockUnits: buying ? units : -units,
          stockAmount: buying ? Math.abs(cash) : -Math.abs(cash),
        };
      }
      return {
        cash,
        investmentKey: row.relatedInvestmentId || undefined,
        investmentDelta:
          type === 'INVESTMENT_PURCHASE' ? Math.abs(cash) : -Math.abs(cash),
      };
    }
    if (type === 'BOND_PURCHASE' || type === 'BOND_MATURITY') {
      const buying = type === 'BOND_PURCHASE';
      return {
        cash,
        bondId: row.relatedBondId || undefined,
        bondUnits: buying ? units : -units,
        bondAmount: buying ? Math.abs(cash) : -Math.abs(cash),
      };
    }
    return { cash };
  }

  private async applyEffect(
    session: ClientSession,
    clientId: string,
    effect: Effect,
    actorId: string,
    reverse = false,
  ) {
    const sign = reverse ? -1 : 1;
    const cash = roundMoney(effect.cash * sign);
    if (cash < 0) {
      const updated = await this.accounts.findOneAndUpdate(
        { accountId: clientId, availableCash: { $gte: roundMoney(-cash) } },
        { $inc: { availableCash: cash } },
        { session, returnDocument: 'after' },
      );
      if (!updated) {
        const message =
          'The client does not have enough available cash for this transaction.';
        await this.notifyBlocked(clientId, message);
        throw new UnprocessableEntityException({
          statusCode: 422,
          code: 'INSUFFICIENT_CASH',
          message,
        });
      }
    } else if (cash > 0) {
      const updated = await this.accounts.findOneAndUpdate(
        { accountId: clientId },
        { $inc: { availableCash: cash } },
        { session, returnDocument: 'after' },
      );
      if (!updated) throw new NotFoundException('Client not found');
    }
    if (effect.investmentKey && effect.investmentDelta) {
      const delta = roundMoney(effect.investmentDelta * sign);
      if (delta < 0) {
        const moved = await this.investments.findOneAndUpdate(
          {
            accountId: clientId,
            key: effect.investmentKey,
            currentValue: { $gte: roundMoney(-delta) },
          },
          { $inc: { invested: delta, currentValue: delta } },
          { session },
        );
        if (!moved) {
          throw new UnprocessableEntityException(
            'That amount is above the value recorded on the investment.',
          );
        }
      } else if (delta > 0) {
        await this.investments.updateOne(
          { accountId: clientId, key: effect.investmentKey },
          { $inc: { invested: delta, currentValue: delta } },
          { session },
        );
      }
    }
    if (effect.bondId && effect.bondUnits) {
      await this.applyBond(
        session,
        clientId,
        effect.bondId,
        effect.bondUnits * sign,
        roundMoney((effect.bondAmount ?? 0) * sign),
        actorId,
        reverse,
      );
    }
    if (effect.stockId && effect.stockUnits) {
      await this.applyStock(
        session,
        clientId,
        effect.stockId,
        effect.stockUnits * sign,
        roundMoney((effect.stockAmount ?? 0) * sign),
        actorId,
      );
    }
  }

  private async applyBond(
    session: ClientSession,
    clientId: string,
    bondId: string,
    units: number,
    amount: number,
    actorId: string,
    reverse: boolean,
  ) {
    const buying = units > 0;
    const bond = await this.bonds.findOneAndUpdate(
      buying
        ? {
            bondId,
            status: reverse ? { $exists: true } : 'ACTIVE',
            remainingUnits: { $gte: units },
          }
        : { bondId },
      { $inc: { remainingUnits: -units } },
      { session, returnDocument: 'after' },
    );
    if (!bond)
      throw new UnprocessableEntityException(
        'That bond does not have enough units available.',
      );
    if (buying) {
      const existing = await this.bondHoldings
        .findOne({ accountId: clientId, bondId })
        .session(session);
      if (existing) {
        existing.units = roundUnits(existing.units + units);
        existing.amount = roundMoney(existing.amount + amount);
        existing.status = 'ACTIVE';
        await existing.save({ session });
      } else {
        await this.bondHoldings.create(
          [
            {
              holdingId: publicId('hld'),
              accountId: clientId,
              clientId,
              bondId,
              units,
              amount,
              purchasePrice: bond.faceValue,
              status: 'ACTIVE',
              createdBy: actorId,
            },
          ],
          { session },
        );
      }
      return;
    }
    const existing = await this.bondHoldings
      .findOne({ accountId: clientId, bondId })
      .session(session);
    if (!existing || existing.units < roundUnits(-units)) {
      throw new UnprocessableEntityException(
        'The client does not hold enough of that bond.',
      );
    }
    existing.units = roundUnits(existing.units + units);
    existing.amount = roundMoney(Math.max(0, existing.amount + amount));
    if (existing.units <= 0) {
      existing.units = 0;
      existing.amount = 0;
      existing.status = 'CLOSED';
    }
    await existing.save({ session });
  }

  private async applyStock(
    session: ClientSession,
    clientId: string,
    stockId: string,
    units: number,
    amount: number,
    actorId: string,
  ) {
    const buying = units > 0;
    const stock = await this.stocks.findOneAndUpdate(
      buying ? { stockId, availableQuantity: { $gte: units } } : { stockId },
      { $inc: { availableQuantity: roundUnits(-units) } },
      { session, returnDocument: 'after' },
    );
    if (!stock) {
      const exists = await this.stocks.exists({ stockId }).session(session);
      if (!exists) throw new NotFoundException('Stock not found');
      throw new UnprocessableEntityException(
        'That stock does not have enough quantity available.',
      );
    }
    const existing = await this.stockHoldings
      .findOne({ accountId: clientId, stockId })
      .session(session);
    if (buying) {
      if (existing) {
        existing.units = roundUnits(existing.units + units);
        existing.amount = roundMoney(existing.amount + amount);
        existing.status = 'ACTIVE';
        await existing.save({ session });
      } else {
        await this.stockHoldings.create(
          [
            {
              holdingId: publicId('hld'),
              accountId: clientId,
              clientId,
              stockId,
              units,
              amount,
              purchasePrice: stock.currentPrice,
              status: 'ACTIVE',
              createdBy: actorId,
            },
          ],
          { session },
        );
      }
      return;
    }
    if (!existing || existing.units < roundUnits(-units)) {
      throw new UnprocessableEntityException(
        'The client does not hold enough of that stock.',
      );
    }
    existing.units = roundUnits(existing.units + units);
    existing.amount = roundMoney(Math.max(0, existing.amount + amount));
    if (existing.units <= 0) {
      existing.units = 0;
      existing.amount = 0;
      existing.status = 'CLOSED';
    }
    await existing.save({ session });
  }

  private async nextReference(
    session: ClientSession,
    clientId: string,
    type: string,
  ) {
    if (type === 'DEPOSIT' || type === 'WITHDRAWAL') {
      const field = type === 'DEPOSIT' ? 'nextDepositRef' : 'nextWithdrawalRef';
      const prefix = type === 'DEPOSIT' ? 'DEP' : 'WDR';
      const previous = await this.accounts.findOneAndUpdate(
        { accountId: clientId },
        { $inc: { [field]: 1 } },
        { session, returnDocument: 'before' },
      );
      if (!previous) throw new NotFoundException('Client not found');
      const sequence =
        type === 'DEPOSIT'
          ? previous.nextDepositRef
          : previous.nextWithdrawalRef;
      return `${prefix}-${sequence}`;
    }
    return `${(TITLES[type] ?? 'TX').slice(0, 3).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
  }

  private async balanceOf(session: ClientSession, accountId: string) {
    const account = await this.accounts
      .findOne({ accountId })
      .session(session)
      .lean();
    if (!account) throw new NotFoundException('Client not found');
    const investments = await this.investments
      .find({ accountId })
      .select('currentValue profit')
      .session(session)
      .lean();
    const assets = await this.assetHoldings(accountId, session);
    return summarise(
      account.availableCash,
      withHoldings(investments, assets.amounts),
    ).currentBalance;
  }

  /**
   * Completed bond purchases that were stored without moving cash or creating
   * a holding. Rows with no bond id are left alone.
   */
  async repairUnappliedBondPurchases(): Promise<number> {
    const rows = await this.transactions
      .find({
        type: 'BOND_PURCHASE',
        status: { $in: ['COMPLETED', 'Completed'] },
        applied: { $ne: true },
        relatedBondId: { $nin: [null, ''] },
      })
      .sort({ createdAt: 1 })
      .lean();
    let repaired = 0;
    for (const candidate of rows) {
      if (!candidate.relatedBondId) continue;
      try {
        const applied = await this.withTransaction(async (session) => {
          const row = await this.transactions
            .findOne({
              _id: candidate._id,
              applied: { $ne: true },
              relatedBondId: candidate.relatedBondId,
            })
            .session(session);
          if (!row?.relatedBondId) return false;
          const bond = await this.bonds
            .findOne({ bondId: row.relatedBondId })
            .session(session);
          if (!bond) return false;
          const cashOut = roundMoney(Math.abs(row.amount));
          const units =
            row.units > 0
              ? row.units
              : bond.faceValue > 0
                ? roundUnits(cashOut / bond.faceValue)
                : 0;
          if (!(cashOut > 0) || !(units > 0)) return false;
          const debited = await this.accounts.findOneAndUpdate(
            {
              accountId: row.accountId,
              availableCash: { $gte: cashOut },
            },
            { $inc: { availableCash: -cashOut } },
            { session, returnDocument: 'after' },
          );
          if (!debited) return false;
          await this.bonds.updateOne(
            { bondId: bond.bondId, remainingUnits: { $gte: units } },
            { $inc: { remainingUnits: -units } },
            { session },
          );
          const existing = await this.bondHoldings
            .findOne({ accountId: row.accountId, bondId: bond.bondId })
            .session(session);
          if (existing) {
            existing.units = roundUnits(existing.units + units);
            existing.amount = roundMoney(existing.amount + cashOut);
            existing.status = 'ACTIVE';
            await existing.save({ session });
          } else {
            await this.bondHoldings.create(
              [
                {
                  holdingId: publicId('hld'),
                  accountId: row.accountId,
                  clientId: row.clientId || row.accountId,
                  bondId: bond.bondId,
                  units,
                  amount: cashOut,
                  purchasePrice: bond.faceValue,
                  status: 'ACTIVE',
                  createdBy: row.createdBy || 'system',
                },
              ],
              { session },
            );
          }
          row.applied = true;
          row.balanceAfter = await this.balanceOf(session, row.accountId);
          await row.save({ session });
          await this.writeAudit(session, {
            actorId: 'system',
            action: 'TRANSACTION_UPDATED',
            entityType: 'TRANSACTION',
            entityId: row.reference,
            previousValue: { applied: false, amount: cashOut },
            newValue: {
              applied: true,
              clientId: row.accountId,
              bondId: bond.bondId,
              amount: cashOut,
              units,
            },
            ip: '',
            description: `Applied bond purchase ${row.reference} that had been saved without moving cash`,
          });
          return true;
        });
        if (applied) repaired += 1;
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'repair error';
        console.error(
          `Bond purchase ${candidate.reference} was not applied: ${detail}`,
        );
      }
    }
    return repaired;
  }

  private async assetHoldings(accountId: string, session?: ClientSession) {
    const bondQuery = this.bondHoldings.find({ accountId });
    const stockQuery = this.stockHoldings.find({ accountId });
    if (session) {
      bondQuery.session(session);
      stockQuery.session(session);
    }
    const [bondRows, stockRows] = await Promise.all([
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
    const presented = [
      ...bondRows.flatMap((row) => {
        const bond = bondById.get(row.bondId);
        if (!bond || !(row.amount > 0)) return [];
        return [
          {
            investmentId: row.holdingId,
            key: row.bondId,
            clientId: row.clientId || row.accountId,
            name: bond.name,
            description: bond.description ?? '',
            type: 'Bond',
            category: 'Fixed income',
            amount: row.amount,
            invested: row.amount,
            currentValue: row.amount,
            units: row.units,
            purchasePrice: row.purchasePrice,
            currentPrice: bond.faceValue,
            investmentDate: '',
            maturityDate: bond.maturityDate ?? '',
            status: row.status,
            expectedReturn: 0,
            actualReturn: 0,
            currency: bond.currency || 'GBP',
            createdBy: row.createdBy ?? '',
            updatedBy: '',
          },
        ];
      }),
      ...stockRows.flatMap((row) => {
        const stock = stockById.get(row.stockId);
        if (!stock || !(row.amount > 0)) return [];
        return [
          {
            investmentId: row.holdingId,
            key: row.stockId,
            clientId: row.clientId || row.accountId,
            name: stock.companyName,
            description: stock.description ?? '',
            type: 'Stock',
            category: 'Equities & funds',
            amount: row.amount,
            invested: row.amount,
            currentValue: row.amount,
            units: row.units,
            purchasePrice: row.purchasePrice,
            currentPrice: stock.currentPrice,
            investmentDate: '',
            maturityDate: '',
            status: row.status,
            expectedReturn: 0,
            actualReturn: 0,
            currency: stock.currency || 'GBP',
            createdBy: row.createdBy ?? '',
            updatedBy: '',
          },
        ];
      }),
    ];
    return {
      bondRows,
      stockRows,
      presented,
      amounts: [
        ...bondRows.map((row) => ({
          amount: bondById.has(row.bondId) ? row.amount : 0,
        })),
        ...stockRows.map((row) => ({
          amount: stockById.has(row.stockId) ? row.amount : 0,
        })),
      ],
    };
  }

  private async requireClient(accountId: string, session?: ClientSession) {
    const query = this.accounts.findOne({ accountId, role: { $ne: 'ADMIN' } });
    if (session) query.session(session);
    const client = await query;
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  /** `BONDS` is the same product account as `bonds`. */
  private productLookupId(id: string): string {
    const value = id.trim().toLowerCase();
    if (value === 'bonds' || value === 'trading' || value === 'deposits') {
      return value;
    }
    return id;
  }

  /**
   * The bonds and trading product accounts show the client's holdings, not
   * only the empty book row. Cash and term deposits are unchanged.
   */
  private async presentProductAccount(
    row: Investment,
    presented: ReturnType<AdminService['presentInvestment']>,
  ) {
    const assets = await this.assetHoldings(row.accountId);
    const holdings = row.key === 'bonds' ? assets.bondRows : assets.stockRows;
    const holdingValue = roundMoney(
      holdings.reduce(
        (sum, item) => sum + (item.amount > 0 ? item.amount : 0),
        0,
      ),
    );
    const currentValue = roundMoney(row.currentValue + holdingValue);
    const invested = roundMoney(row.invested + holdingValue);
    const investments = await this.investments
      .find({ accountId: row.accountId })
      .select('currentValue profit')
      .lean();
    const account = await this.accounts
      .findOne({ accountId: row.accountId })
      .select('availableCash')
      .lean();
    const summary = summarise(
      account?.availableCash ?? 0,
      withHoldings(investments, assets.amounts),
    );
    const weights = holdingWeights(
      currentValue,
      summary.activelyInvested,
      summary.currentBalance,
    );
    const types =
      row.key === 'bonds'
        ? ['BOND_PURCHASE', 'BOND_MATURITY']
        : ['INVESTMENT_PURCHASE', 'INVESTMENT_SALE'];
    const filter: QueryFilter<Transaction> = {
      accountId: row.accountId,
      type: { $in: types },
      status: { $in: ['COMPLETED', 'Completed'] },
    };
    if (row.key === 'trading') {
      filter.relatedStockId = { $nin: [null, ''] };
    }
    const rows = await this.transactions
      .find(filter)
      .sort({ sortKey: -1, createdAt: -1 })
      .limit(50)
      .lean();
    return {
      ...presented,
      amount: currentValue,
      invested,
      currentValue,
      weight: weights.investedWeight,
      portfolioShare: weights.portfolioShare,
      activity: rows.map((item) => ({
        reference: item.reference,
        title: item.title,
        dateLabel: item.dateLabel,
        amount: item.amount,
        status: item.status === 'Completed' ? 'COMPLETED' : item.status,
        investment: row.name,
        type: item.type,
      })),
    };
  }

  private async findInvestment(
    id: string,
    clientId?: string,
    session?: ClientSession,
  ) {
    const parts = id.split(':');
    const or: QueryFilter<Investment>[] = [{ investmentId: id }, { key: id }];
    if (parts.length === 2) or.push({ accountId: parts[0], key: parts[1] });
    const filter: QueryFilter<Investment> = clientId
      ? { accountId: clientId, $or: or }
      : { $or: or };
    const query = this.investments.find(filter).limit(2);
    if (session) query.session(session);
    const rows = await query;
    if (rows.length === 1) return rows[0];
    if (rows.length === 0) throw new NotFoundException('Investment not found');
    throw new UnprocessableEntityException(
      'That investment id matches more than one client.',
    );
  }

  private async clientNames(ids: string[]) {
    const unique = [...new Set(ids.filter(Boolean))];
    const rows = unique.length
      ? await this.accounts.find({ accountId: { $in: unique } }).lean()
      : [];
    return new Map(rows.map((row) => [row.accountId, this.displayName(row)]));
  }

  private displayName(account: {
    title?: string;
    firstName: string;
    lastName?: string;
  }) {
    return [account.title, account.firstName, account.lastName]
      .filter(Boolean)
      .join(' ');
  }

  private presentAdministrator(account: {
    accountId: string;
    title?: string;
    firstName: string;
    lastName?: string;
    email: string;
    role?: string;
    status: string;
  }) {
    return {
      accountId: account.accountId,
      name: this.displayName(account),
      email: account.email,
      role: roleOf(account),
      status: account.status,
    };
  }

  private presentClient(
    account: Account,
    investments: { currentValue: number; profit: number }[],
  ) {
    return {
      accountId: account.accountId,
      role: roleOf(account),
      title: account.title ?? '',
      firstName: account.firstName,
      lastName: account.lastName ?? '',
      displayName: this.displayName(account),
      email: account.email,
      homePhone: account.homePhone ?? '',
      mobilePhone: account.mobilePhone ?? '',
      dateOfBirth: account.dateOfBirth ?? '',
      houseNumber: account.houseNumber ?? '',
      street: account.street ?? '',
      town: account.town ?? '',
      postcode: account.postcode ?? '',
      country: account.country ?? '',
      membership: account.membership,
      accountType: account.accountType,
      baseCurrency: account.baseCurrency,
      status: account.status,
      availableCash: account.availableCash,
      summary: summarise(account.availableCash, investments),
    };
  }

  private presentInvestment(row: Investment) {
    return {
      investmentId: row.investmentId || `${row.accountId}:${row.key}`,
      key: row.key,
      clientId: row.clientId || row.accountId,
      name: row.name,
      description: row.description ?? '',
      type: row.type || row.category,
      category: row.category,
      amount: row.currentValue,
      invested: row.invested,
      currentValue: row.currentValue,
      units: row.units ?? 0,
      purchasePrice: row.purchasePrice ?? 0,
      currentPrice: row.currentPrice ?? 0,
      investmentDate: row.investmentDate ?? '',
      maturityDate: row.maturityDate ?? '',
      status: row.status,
      expectedReturn: row.expectedReturn ?? 0,
      actualReturn: row.actualReturn ?? row.profit ?? 0,
      currency: row.currency || 'GBP',
      createdBy: row.createdBy ?? '',
      updatedBy: row.updatedBy ?? '',
    };
  }

  private presentTransaction(row: Transaction, names: Map<string, string>) {
    const created = (row as Transaction & { createdAt?: Date }).createdAt;
    return {
      transactionId: row.transactionId || row.reference,
      reference: row.reference,
      clientId: row.clientId || row.accountId,
      clientName: names.get(row.accountId) ?? row.accountId,
      type:
        row.type ||
        (row.deposit
          ? 'DEPOSIT'
          : row.title === 'Withdrawal'
            ? 'WITHDRAWAL'
            : 'ADJUSTMENT'),
      amount: row.amount,
      currency: row.currency || 'GBP',
      status: canonicalStatus(row.status),
      description: row.description || row.title,
      notes: row.notes ?? '',
      date: created ? created.toISOString() : row.sortKey,
      dateLabel: row.dateLabel,
      createdBy: row.createdBy ?? '',
      updatedBy: row.updatedBy ?? '',
      relatedInvestmentId: row.relatedInvestmentId ?? '',
      relatedBondId: row.relatedBondId ?? '',
      relatedStockId: row.relatedStockId ?? '',
      balanceAfter: row.balanceAfter,
    };
  }

  private presentBond(row: Bond) {
    return {
      bondId: row.bondId,
      name: row.name,
      code: row.code,
      issuer: row.issuer,
      description: row.description,
      faceValue: row.faceValue,
      minimumInvestment: row.minimumInvestment,
      couponRate: row.couponRate,
      interestFrequency: row.interestFrequency,
      issueDate: row.issueDate,
      maturityDate: row.maturityDate,
      currency: row.currency,
      riskLevel: row.riskLevel,
      status: row.status,
      totalAvailableUnits: row.totalAvailableUnits,
      remainingUnits: row.remainingUnits,
      terms: row.terms,
      createdBy: row.createdBy,
      updatedBy: row.updatedBy,
    };
  }

  private presentBondHolding(row: BondHolding) {
    return {
      holdingId: row.holdingId,
      clientId: row.clientId || row.accountId,
      bondId: row.bondId,
      units: row.units,
      amount: row.amount,
      purchasePrice: row.purchasePrice,
      status: row.status,
    };
  }

  private presentStock(row: Stock) {
    return {
      stockId: row.stockId,
      symbol: row.symbol,
      companyName: row.companyName,
      description: row.description,
      exchange: row.exchange,
      sector: row.sector,
      currentPrice: row.currentPrice,
      currency: row.currency,
      status: row.status,
      availableQuantity: row.availableQuantity,
      createdBy: row.createdBy,
      updatedBy: row.updatedBy,
    };
  }

  private presentStockHolding(row: StockHolding) {
    return {
      holdingId: row.holdingId,
      clientId: row.clientId || row.accountId,
      stockId: row.stockId,
      units: row.units,
      amount: row.amount,
      purchasePrice: row.purchasePrice,
      status: row.status,
    };
  }

  private async activity() {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - 30);
    const rows = await this.transactions
      .find({
        createdAt: { $gte: since },
        status: { $in: ['COMPLETED', 'Completed'] },
      })
      .select('sortKey amount')
      .lean();
    const totals = new Map<string, number>();
    for (const row of rows) {
      totals.set(
        row.sortKey,
        roundMoney((totals.get(row.sortKey) ?? 0) + row.amount),
      );
    }
    return [...totals.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([sortKey, value]) => ({ label: sortKey.slice(5), value }));
  }

  private async writeAudit(
    session: ClientSession | null,
    input: {
      actorId: string;
      action: string;
      entityType: string;
      entityId: string;
      previousValue: Record<string, unknown> | null;
      newValue: Record<string, unknown> | null;
      ip: string;
      description: string;
    },
  ) {
    const doc = {
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      previousValue: scrub(input.previousValue),
      newValue: scrub(input.newValue),
      ipAddress: input.ip,
      timestamp: new Date(),
      description: input.description,
    };
    if (session) await this.audits.create([doc], { session });
    else await this.audits.create(doc);
  }

  private transactionFilter(
    id: string,
    clientId?: string,
  ): QueryFilter<Transaction> {
    const filter: QueryFilter<Transaction> = {
      $or: [{ reference: id }, { transactionId: id }],
    };
    if (clientId) filter.accountId = clientId;
    return filter;
  }

  private singleTransaction<T>(rows: T[]): T {
    if (rows.length > 1) {
      throw new ConflictException(
        'More than one transaction uses that reference. Include the client id.',
      );
    }
    const row = rows[0];
    if (!row) throw new NotFoundException('Transaction not found');
    return row;
  }

  private filters(query: ListQueryDto): ListQueryDto {
    return {
      q: textField(query.q, 120),
      status: textField(query.status, 40),
      type: textField(query.type, 40),
      clientId: textField(query.clientId, 40),
      page: textField(query.page, 8),
      limit: textField(query.limit, 8),
      skip: textField(query.skip, 12),
    };
  }

  private async assertCanAssign(account: {
    accountId: string;
    status?: string;
    kycStatus?: string;
  }) {
    const block = assignmentBlockReason(account);
    if (!block) return;
    await this.notifyBlocked(account.accountId, block.message);
    throw new UnprocessableEntityException({
      statusCode: 422,
      code: block.code,
      message: block.message,
    });
  }

  private async notifyBlocked(clientId: string, message: string) {
    await this.alerts.notify({
      key: `blocked-${clientId}-${Date.now()}-${randomBytes(3).toString('hex')}`,
      title: 'Assignment blocked',
      body: `An assignment for client ${clientId} was blocked. ${message}`,
      href: '/admin/clients',
    });
  }

  /** Cash leaves the client and a completed purchase row is stored with the holding. */
  private async recordInvestmentPurchase(
    session: ClientSession,
    actorId: string,
    row: Investment,
    amount: number,
    reference: string,
  ) {
    const balanceAfter = await this.balanceOf(session, row.accountId);
    const stamp = todayStamp();
    const mask = cashMask(row.accountId);
    await this.transactions.create(
      [
        {
          accountId: row.accountId,
          clientId: row.clientId || row.accountId,
          reference,
          transactionId: reference,
          title: 'Investment purchase',
          account: `Cash · ${mask}`,
          investment: row.name,
          dateLabel: stamp.dateLabel,
          sortKey: stamp.sortKey,
          status: 'COMPLETED',
          amount: roundMoney(-amount),
          balanceAfter,
          method: 'Administrator',
          icon: 'chart',
          recent: true,
          deposit: false,
          funding: true,
          type: 'INVESTMENT_PURCHASE',
          currency: row.currency || 'GBP',
          description: `Allocated ${amount} from available cash to ${row.name}.`,
          notes: '',
          createdBy: actorId,
          updatedBy: actorId,
          relatedInvestmentId: row.key,
          applied: true,
        },
      ],
      { session },
    );
    await this.writeAudit(session, {
      actorId,
      action: 'TRANSACTION_CREATED',
      entityType: 'TRANSACTION',
      entityId: reference,
      previousValue: null,
      newValue: {
        clientId: row.accountId,
        type: 'INVESTMENT_PURCHASE',
        amount: roundMoney(-amount),
        status: 'COMPLETED',
        investmentId: row.key,
      },
      ip: '',
      description: `Investment purchase ${reference} for client ${row.accountId}`,
    });
  }

  /**
   * Moves available cash by the opposite of the holding change and stores that
   * as a completed ledger row. Reversal applies the inverse of this row.
   */
  private async recordBookAdjustment(
    session: ClientSession,
    actorId: string,
    row: Investment,
    bookDelta: number,
    previousAmount: number,
  ) {
    const cashDelta = roundMoney(-bookDelta);
    if (bookDelta > 0) {
      const debited = await this.accounts.findOneAndUpdate(
        { accountId: row.accountId, availableCash: { $gte: bookDelta } },
        { $inc: { availableCash: cashDelta } },
        { session, returnDocument: 'after' },
      );
      if (!debited) {
        const message =
          'The client does not have enough available cash for this investment.';
        await this.notifyBlocked(row.accountId, message);
        const fresh = await this.accounts
          .findOne({ accountId: row.accountId })
          .select('availableCash')
          .session(session)
          .lean();
        throw new UnprocessableEntityException({
          statusCode: 422,
          code: 'INSUFFICIENT_CASH',
          message,
          availableCash: fresh?.availableCash ?? 0,
        });
      }
    } else {
      const credited = await this.accounts.findOneAndUpdate(
        { accountId: row.accountId },
        { $inc: { availableCash: cashDelta } },
        { session, returnDocument: 'after' },
      );
      if (!credited) throw new NotFoundException('Client not found');
    }
    const reference = `ADJ-${randomBytes(4).toString('hex').toUpperCase()}`;
    const balanceAfter = await this.balanceOf(session, row.accountId);
    const stamp = todayStamp();
    const mask = cashMask(row.accountId);
    const nextAmount = roundMoney(previousAmount + bookDelta);
    await this.transactions.create(
      [
        {
          accountId: row.accountId,
          clientId: row.clientId || row.accountId,
          reference,
          transactionId: reference,
          title: BOOK_ADJUSTMENT,
          account: `Cash · ${mask}`,
          investment: row.name,
          dateLabel: stamp.dateLabel,
          sortKey: stamp.sortKey,
          status: 'COMPLETED',
          amount: cashDelta,
          balanceAfter,
          method: BOOK_ADJUSTMENT,
          icon: 'chart',
          recent: true,
          deposit: false,
          funding: true,
          type: 'ADJUSTMENT',
          currency: row.currency || 'GBP',
          description: `Recorded value of ${row.name} set from ${previousAmount} to ${nextAmount}. Available cash changed by ${cashDelta}.`,
          notes: '',
          createdBy: actorId,
          updatedBy: actorId,
          relatedInvestmentId: row.key,
          applied: true,
        },
      ],
      { session },
    );
    await this.writeAudit(session, {
      actorId,
      action: 'TRANSACTION_CREATED',
      entityType: 'TRANSACTION',
      entityId: reference,
      previousValue: { amount: previousAmount },
      newValue: {
        clientId: row.accountId,
        type: 'ADJUSTMENT',
        amount: cashDelta,
        holdingDelta: bookDelta,
        status: 'COMPLETED',
        investmentId: row.key,
      },
      ip: '',
      description: `Investment amount change ${reference} for client ${row.accountId}`,
    });
  }

  private async touchAdminLock(session: ClientSession) {
    const locks = this.connection.collection<{
      _id: string;
      createdAt?: Date;
      touchedAt?: Date;
    }>('admin_locks');
    await locks.updateOne(
      { _id: 'administrators' },
      { $setOnInsert: { createdAt: new Date() } },
      { upsert: true },
    );
    await locks.updateOne(
      { _id: 'administrators' },
      { $set: { touchedAt: new Date() } },
      { session },
    );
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

  private assertDateOrder(start: string, end: string) {
    if (start && end && end < start) {
      throw new UnprocessableEntityException(
        'The end date must be on or after the start date.',
      );
    }
  }
}

function ledgerWindow(query: { page?: string; limit?: string; skip?: string }) {
  return pageWindow(query.page, query.limit, query.skip, {
    defaultLimit: 100,
    maxLimit: 500,
  });
}

function paging(page?: string, limit?: string) {
  const parsedLimit = Number(limit);
  const parsedPage = Number(page);
  const pageSize = Math.min(
    100,
    Math.max(
      1,
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.floor(parsedLimit)
        : 20,
    ),
  );
  const current = Math.min(
    10_000,
    Math.max(
      1,
      Number.isFinite(parsedPage) && parsedPage > 0
        ? Math.floor(parsedPage)
        : 1,
    ),
  );
  return { page: current, pageSize, skip: (current - 1) * pageSize };
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function publicId(prefix: string) {
  return `${prefix}-${randomBytes(6).toString('hex')}`;
}

function canonicalStatus(status: string) {
  if (status === 'Completed') return 'COMPLETED';
  return status;
}

function roundUnits(value: number) {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function scrub(value: Record<string, unknown> | null) {
  if (!value) return null;
  const copy = { ...value };
  delete copy.password;
  delete copy.passwordHash;
  delete copy.password_hash;
  return copy;
}
