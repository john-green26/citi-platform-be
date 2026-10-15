"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminService = void 0;
const node_crypto_1 = require("node:crypto");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const admin_notify_service_1 = require("../auth/admin-notify.service");
const auth_service_1 = require("../auth/auth.service");
const roles_1 = require("../auth/roles");
const kyc_service_1 = require("./kyc.service");
const figures_1 = require("./figures");
const http_1 = require("./http");
const money_1 = require("./money");
const rules_1 = require("./rules");
const schemas_1 = require("./schemas");
const BOOK_ADJUSTMENT = 'Book adjustment';
const TITLES = {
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
let AdminService = class AdminService {
    connection;
    auth;
    accounts;
    investments;
    transactions;
    bonds;
    bondHoldings;
    stocks;
    stockHoldings;
    audits;
    kyc;
    alerts;
    constructor(connection, auth, accounts, investments, transactions, bonds, bondHoldings, stocks, stockHoldings, audits, kyc, alerts) {
        this.connection = connection;
        this.auth = auth;
        this.accounts = accounts;
        this.investments = investments;
        this.transactions = transactions;
        this.bonds = bonds;
        this.bondHoldings = bondHoldings;
        this.stocks = stocks;
        this.stockHoldings = stockHoldings;
        this.audits = audits;
        this.kyc = kyc;
        this.alerts = alerts;
    }
    createClient(actorId, dto, ip) {
        return this.auth.createClient({
            name: dto.name,
            email: dto.email,
            password: dto.password,
            actorId,
            ip,
        });
    }
    async summary() {
        const clientFilter = { role: { $ne: 'ADMIN' } };
        const [totalClients, cashRows, investedRows, totalInvestments, totalTransactions, pendingTransactions, activeBonds, activeStocks, recentTransactions, recentClients, recentInvestments, pendingActions,] = await Promise.all([
            this.accounts.countDocuments(clientFilter),
            this.accounts.aggregate([
                { $match: clientFilter },
                { $group: { _id: null, cash: { $sum: '$availableCash' } } },
            ]),
            this.investments.aggregate([
                { $group: { _id: null, value: { $sum: '$currentValue' } } },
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
        const availableCash = (0, figures_1.roundMoney)((0, money_1.penceToPounds)(cashRows[0]?.cash ?? 0));
        const activelyInvested = (0, figures_1.roundMoney)((0, money_1.penceToPounds)(investedRows[0]?.value ?? 0));
        const names = await this.clientNames([
            ...recentTransactions.map((row) => row.accountId),
            ...pendingActions.map((row) => row.accountId),
        ]);
        return {
            totalClients,
            totalAssets: (0, figures_1.roundMoney)(availableCash + activelyInvested),
            totalInvestments,
            totalTransactions,
            pendingTransactions,
            activeBonds,
            activeStocks,
            portfolioSummary: {
                availableCash,
                activelyInvested,
                currentBalance: (0, figures_1.roundMoney)(availableCash + activelyInvested),
            },
            recentTransactions: recentTransactions.map((row) => this.presentTransaction(row, names)),
            recentClients: recentClients.map((row) => this.presentClient(row, [])),
            recentInvestments: recentInvestments.map((row) => this.presentInvestment(row)),
            pendingActions: pendingActions.map((row) => this.presentTransaction(row, names)),
            activity: await this.activity(),
        };
    }
    async reports() {
        const [summary, grouped, audits] = await Promise.all([
            this.summary(),
            this.transactions.aggregate([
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
                amount: (0, figures_1.roundMoney)((0, money_1.penceToPounds)(row.amount)),
            })),
            audits: audits.items,
        };
    }
    async settings(accountId) {
        const account = await this.accounts.findOne({ accountId }).lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        const investments = await this.investments
            .find({ accountId })
            .select('currentValue profit')
            .lean();
        return this.presentClient(account, investments);
    }
    async setClientStatus(actorId, accountId, status, ip) {
        const updated = await this.withTransaction(async (session) => {
            const account = await this.accounts
                .findOne({ accountId })
                .session(session);
            if (!account)
                throw new common_1.NotFoundException('Account not found');
            if ((0, roles_1.roleOf)(account) === 'ADMIN' && status !== 'Active') {
                await this.touchAdminLock(session);
                const activeAdmins = await this.accounts
                    .countDocuments({ role: 'ADMIN', status: 'Active' })
                    .session(session);
                const reason = (0, rules_1.suspensionBlockReason)({
                    actorId,
                    targetId: account.accountId,
                    targetIsAdmin: true,
                    targetStatus: account.status,
                    nextStatus: status,
                    activeAdminCount: activeAdmins,
                });
                if (reason)
                    throw new common_1.UnprocessableEntityException(reason);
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
        if (updated.revoke)
            await this.auth.revokeSessions(accountId);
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
    async setAdministratorPassword(actorId, targetId, password, currentPassword, ip) {
        return this.auth.replaceAdministratorPassword({
            actorId,
            targetId,
            password,
            currentPassword,
            ip,
        });
    }
    async listClients(query) {
        query = this.filters(query);
        const { page, pageSize, skip } = paging(query.page, query.limit);
        const filter = { role: { $ne: 'ADMIN' } };
        if (query.status)
            filter.status = query.status;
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
    async getClientAccount(accountId) {
        return this.requireClient(accountId);
    }
    async getClient(accountId) {
        const account = await this.requireClient(accountId);
        const investments = await this.investments.find({ accountId }).lean();
        const [transactions, bonds, stocks, kyc] = await Promise.all([
            this.transactions
                .find({ accountId })
                .sort({ createdAt: -1 })
                .limit(8)
                .lean(),
            this.bondHoldings.find({ accountId }).lean(),
            this.stockHoldings.find({ accountId }).lean(),
            this.kyc.overview(accountId),
        ]);
        const names = await this.clientNames([accountId]);
        return {
            client: this.presentClient(account, investments),
            investments: investments.map((row) => this.presentInvestment(row)),
            transactions: transactions.map((row) => this.presentTransaction(row, names)),
            bonds: bonds.map((row) => this.presentBondHolding(row)),
            stocks: stocks.map((row) => this.presentStockHolding(row)),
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
    async listTransactions(query, actor) {
        query = this.filters(query);
        const admin = !actor || (0, roles_1.roleOf)(actor) === 'ADMIN';
        const { page, pageSize, skip } = ledgerWindow(query);
        const filter = {};
        if (!admin)
            filter.accountId = actor?.accountId;
        else if (query.clientId)
            filter.accountId = query.clientId;
        if (query.status === 'COMPLETED')
            filter.status = { $in: ['COMPLETED', 'Completed'] };
        else if (query.status)
            filter.status = query.status;
        if (query.type)
            filter.type = query.type;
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
    async getTransaction(reference, actor, clientId) {
        const ownerId = (0, http_1.textField)(clientId, 40);
        const rows = await this.transactions
            .find((0, roles_1.roleOf)(actor) === 'ADMIN'
            ? this.transactionFilter(reference, ownerId)
            : { reference, accountId: actor.accountId })
            .limit(2)
            .lean();
        const row = this.singleTransaction(rows);
        const names = await this.clientNames([row.accountId]);
        return this.presentTransaction(row, names);
    }
    async createTransaction(actorId, dto, ip) {
        return this.withTransaction(async (session) => {
            const client = await this.requireClient(dto.clientId, session);
            const before = client.availableCash;
            const status = dto.status ?? 'PENDING';
            const effect = await this.planEffect(session, client.accountId, dto, false);
            if (status === 'COMPLETED') {
                await this.assertCanAssign(client);
                await this.applyEffect(session, client.accountId, effect, actorId);
            }
            const reference = await this.nextReference(session, client.accountId, dto.type);
            const balanceAfter = await this.balanceOf(session, client.accountId);
            const fresh = await this.accounts
                .findOne({ accountId: client.accountId })
                .session(session)
                .lean();
            const stamp = (0, figures_1.todayStamp)();
            const mask = (0, figures_1.cashMask)(client.accountId);
            const signed = (0, figures_1.roundMoney)(effect.cash);
            const [created] = await this.transactions.create([
                {
                    accountId: client.accountId,
                    clientId: client.accountId,
                    reference,
                    transactionId: reference,
                    title: TITLES[dto.type] ?? dto.type,
                    account: `Cash · ${mask}`,
                    investment: dto.investmentId || dto.bondId || dto.stockId || 'Cash account',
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
            ], { session });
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
    async updateTransaction(actorId, id, dto, ip) {
        return this.withTransaction(async (session) => {
            const ownerId = (0, http_1.textField)(dto.clientId, 40);
            const matches = await this.transactions
                .find(this.transactionFilter(id, ownerId))
                .limit(2)
                .session(session);
            const row = this.singleTransaction(matches);
            const owner = await this.accounts
                .findOne({ accountId: row.accountId })
                .session(session)
                .lean();
            if (!owner)
                throw new common_1.NotFoundException('Account not found');
            const previous = {
                status: canonicalStatus(row.status),
                notes: row.notes ?? '',
                description: row.description ?? '',
                availableCash: owner.availableCash,
            };
            if (dto.status && dto.status !== canonicalStatus(row.status)) {
                if (!(0, rules_1.canTransitionStatus)(row.status, dto.status)) {
                    throw new common_1.UnprocessableEntityException('That status change is not allowed.');
                }
                if (dto.status === 'COMPLETED' && !row.applied) {
                    await this.assertCanAssign(owner);
                    await this.applyEffect(session, row.accountId, this.effectFromRow(row), actorId);
                    row.applied = true;
                }
                if (dto.status === 'REVERSED' &&
                    (0, rules_1.isLedgerApplied)(row.status, Boolean(row.applied))) {
                    await this.applyEffect(session, row.accountId, this.effectFromRow(row), actorId, true);
                    row.applied = false;
                }
                row.status = dto.status;
            }
            if (typeof dto.notes === 'string')
                row.notes = dto.notes.trim();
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
    async listInvestments(query, actor) {
        query = this.filters(query);
        const admin = (0, roles_1.roleOf)(actor) === 'ADMIN';
        const { page, pageSize, skip } = ledgerWindow(query);
        const filter = {};
        if (!admin)
            filter.accountId = actor.accountId;
        else if (query.clientId)
            filter.accountId = query.clientId;
        if (query.status)
            filter.status = query.status;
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
        return {
            items: rows.map((row) => this.presentInvestment(row)),
            page,
            pageSize,
            total,
        };
    }
    async getInvestment(actor, id) {
        const admin = (0, roles_1.roleOf)(actor) === 'ADMIN';
        const row = await this.findInvestment(id, admin ? undefined : actor.accountId);
        return this.presentInvestment(row.toObject());
    }
    async createInvestment(actorId, dto, ip) {
        const investmentDate = (0, http_1.parseDay)(dto.investmentDate, 'an investment date');
        const maturityDate = (0, http_1.parseDay)(dto.maturityDate, 'a maturity date');
        this.assertDateOrder(investmentDate, maturityDate);
        const amount = (0, figures_1.roundMoney)(dto.amount);
        if (!(amount >= 0)) {
            throw new common_1.UnprocessableEntityException('Enter an amount of zero or more.');
        }
        try {
            return await this.withTransaction(async (session) => {
                const client = await this.requireClient(dto.clientId, session);
                await this.assertCanAssign(client);
                const key = publicId('inv');
                let cashBefore = client.availableCash;
                let reference = '';
                if (amount > 0) {
                    const debited = await this.accounts.findOneAndUpdate({
                        accountId: client.accountId,
                        availableCash: { $gte: amount },
                    }, { $inc: { availableCash: -amount, nextTransferRef: 1 } }, { session, returnDocument: 'before' });
                    if (!debited) {
                        const message = 'The client does not have enough available cash for this investment.';
                        await this.notifyBlocked(client.accountId, message);
                        const fresh = await this.accounts
                            .findOne({ accountId: client.accountId })
                            .select('availableCash')
                            .session(session)
                            .lean();
                        throw new common_1.UnprocessableEntityException({
                            statusCode: 422,
                            code: 'INSUFFICIENT_CASH',
                            message,
                            availableCash: fresh?.availableCash ?? 0,
                        });
                    }
                    cashBefore = debited.availableCash;
                    reference = `TRF-${debited.nextTransferRef}`;
                }
                const [created] = await this.investments.create([
                    {
                        accountId: client.accountId,
                        clientId: client.accountId,
                        key,
                        investmentId: key,
                        name: dto.name.trim(),
                        description: dto.description?.trim() ?? '',
                        category: dto.type.trim(),
                        type: dto.type.trim(),
                        mask: (0, figures_1.productMask)(client.accountId, 4000 + Math.floor(Math.random() * 5000)),
                        invested: amount,
                        currentValue: amount,
                        profit: (0, figures_1.roundMoney)(dto.actualReturn ?? 0),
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
                ], { session });
                if (amount > 0 && reference) {
                    await this.recordInvestmentPurchase(session, actorId, created, amount, reference);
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
        }
        catch (error) {
            (0, http_1.conflictFromDuplicate)(error, 'An investment with that id already exists.');
        }
    }
    async updateInvestment(actorId, id, dto, ip) {
        return this.withTransaction(async (session) => {
            const row = await this.findInvestment(id, undefined, session);
            if (dto.clientId && dto.clientId !== row.accountId) {
                throw new common_1.UnprocessableEntityException('An investment cannot be moved to another client.');
            }
            const previous = this.presentInvestment(row.toObject());
            const cashBefore = await this.accounts
                .findOne({ accountId: row.accountId })
                .select('availableCash')
                .session(session)
                .lean();
            if (dto.name)
                row.name = dto.name.trim();
            if (typeof dto.description === 'string')
                row.description = dto.description.trim();
            if (dto.type) {
                row.type = dto.type.trim();
                row.category = dto.type.trim();
            }
            let bookDelta = 0;
            if (typeof dto.amount === 'number') {
                const amount = (0, figures_1.roundMoney)(dto.amount);
                bookDelta = (0, figures_1.roundMoney)(amount - row.currentValue);
                row.invested = amount;
                row.currentValue = amount;
            }
            if (typeof dto.units === 'number')
                row.units = dto.units;
            if (typeof dto.purchasePrice === 'number')
                row.purchasePrice = dto.purchasePrice;
            if (typeof dto.currentPrice === 'number')
                row.currentPrice = dto.currentPrice;
            if (dto.investmentDate !== undefined)
                row.investmentDate = (0, http_1.parseDay)(dto.investmentDate, 'an investment date');
            if (dto.maturityDate !== undefined)
                row.maturityDate = (0, http_1.parseDay)(dto.maturityDate, 'a maturity date');
            this.assertDateOrder(row.investmentDate, row.maturityDate);
            if (dto.status)
                row.status = dto.status;
            if (typeof dto.expectedReturn === 'number')
                row.expectedReturn = dto.expectedReturn;
            if (typeof dto.actualReturn === 'number') {
                row.actualReturn = dto.actualReturn;
                row.profit = (0, figures_1.roundMoney)(dto.actualReturn);
            }
            if (dto.currency)
                row.currency = dto.currency;
            row.updatedBy = actorId;
            await row.save({ session });
            if (bookDelta !== 0) {
                await this.recordBookAdjustment(session, actorId, row, bookDelta, previous.amount);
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
    async listBonds(actor, query) {
        query = this.filters(query);
        const admin = (0, roles_1.roleOf)(actor) === 'ADMIN';
        const { page, pageSize, skip } = paging(query.page, query.limit);
        const filter = {};
        if (!admin)
            filter.status = 'ACTIVE';
        else if (query.status)
            filter.status = query.status;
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
                .find(!admin
                ? { accountId: actor.accountId }
                : query.clientId
                    ? { accountId: query.clientId }
                    : { accountId: '__none__' })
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
    async getBond(actor, bondId) {
        const bond = await this.bonds.findOne({ bondId }).lean();
        if (!bond)
            throw new common_1.NotFoundException('Bond not found');
        const admin = (0, roles_1.roleOf)(actor) === 'ADMIN';
        const holding = await this.bondHoldings
            .findOne({ bondId, accountId: actor.accountId })
            .lean();
        if (!admin && bond.status !== 'ACTIVE' && !holding)
            throw new common_1.NotFoundException('Bond not found');
        return {
            bond: this.presentBond(bond),
            holding: holding ? this.presentBondHolding(holding) : null,
        };
    }
    async createBond(actorId, dto, ip) {
        const issueDate = (0, http_1.parseDay)(dto.issueDate, 'an issue date');
        const maturityDate = (0, http_1.parseDay)(dto.maturityDate, 'a maturity date');
        this.assertDateOrder(issueDate, maturityDate);
        const bondId = publicId('bond');
        try {
            const created = await this.bonds.create({
                bondId,
                name: dto.name.trim(),
                code: dto.code.trim().toUpperCase(),
                issuer: dto.issuer?.trim() ?? '',
                description: dto.description?.trim() ?? '',
                faceValue: (0, figures_1.roundMoney)(dto.faceValue),
                minimumInvestment: (0, figures_1.roundMoney)(dto.minimumInvestment),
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
        }
        catch (error) {
            (0, http_1.conflictFromDuplicate)(error, 'A bond with that code already exists.');
        }
    }
    async updateBond(actorId, bondId, dto, ip) {
        return this.withTransaction(async (session) => {
            const row = await this.bonds.findOne({ bondId }).session(session);
            if (!row)
                throw new common_1.NotFoundException('Bond not found');
            const previous = this.presentBond(row.toObject());
            if (dto.status && dto.status !== row.status) {
                if (!(0, rules_1.canTransitionBond)(row.status, dto.status)) {
                    throw new common_1.UnprocessableEntityException('That status change is not allowed.');
                }
                row.status = dto.status;
            }
            if (dto.name)
                row.name = dto.name.trim();
            if (dto.code)
                row.code = dto.code.trim().toUpperCase();
            if (typeof dto.issuer === 'string')
                row.issuer = dto.issuer.trim();
            if (typeof dto.description === 'string')
                row.description = dto.description.trim();
            if (typeof dto.faceValue === 'number')
                row.faceValue = (0, figures_1.roundMoney)(dto.faceValue);
            if (typeof dto.minimumInvestment === 'number')
                row.minimumInvestment = (0, figures_1.roundMoney)(dto.minimumInvestment);
            if (typeof dto.couponRate === 'number')
                row.couponRate = dto.couponRate;
            if (typeof dto.interestFrequency === 'string')
                row.interestFrequency = dto.interestFrequency.trim();
            if (dto.issueDate !== undefined)
                row.issueDate = (0, http_1.parseDay)(dto.issueDate, 'an issue date');
            if (dto.maturityDate !== undefined)
                row.maturityDate = (0, http_1.parseDay)(dto.maturityDate, 'a maturity date');
            this.assertDateOrder(row.issueDate, row.maturityDate);
            if (dto.currency)
                row.currency = dto.currency;
            if (typeof dto.riskLevel === 'string')
                row.riskLevel = dto.riskLevel.trim();
            if (typeof dto.totalAvailableUnits === 'number')
                row.totalAvailableUnits = dto.totalAvailableUnits;
            if (typeof dto.remainingUnits === 'number')
                row.remainingUnits = dto.remainingUnits;
            if (row.remainingUnits > row.totalAvailableUnits) {
                throw new common_1.UnprocessableEntityException('Remaining units cannot exceed the units available.');
            }
            const held = await this.bondHoldings
                .find({ bondId: row.bondId, status: { $ne: 'CLOSED' } })
                .select('units')
                .session(session)
                .lean();
            const sold = held.reduce((sum, item) => sum + item.units, 0);
            if (roundUnits(row.totalAvailableUnits - row.remainingUnits) + 0.0001 <
                sold) {
                throw new common_1.UnprocessableEntityException('Remaining units cannot ignore units already held by clients.');
            }
            if (typeof dto.terms === 'string')
                row.terms = dto.terms.trim();
            row.updatedBy = actorId;
            try {
                await row.save({ session });
            }
            catch (error) {
                (0, http_1.conflictFromDuplicate)(error, 'A bond with that code already exists.');
            }
            const next = this.presentBond(row.toObject());
            await this.writeAudit(session, {
                actorId,
                action: dto.status && dto.status !== previous.status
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
    async bondInvestors(bondId) {
        const bond = await this.bonds.findOne({ bondId }).lean();
        if (!bond)
            throw new common_1.NotFoundException('Bond not found');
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
    async listStocks(actor, query) {
        query = this.filters(query);
        const admin = (0, roles_1.roleOf)(actor) === 'ADMIN';
        const { page, pageSize, skip } = paging(query.page, query.limit);
        const filter = {};
        if (!admin)
            filter.status = 'ACTIVE';
        else if (query.status)
            filter.status = query.status;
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
                .find(!admin
                ? { accountId: actor.accountId }
                : query.clientId
                    ? { accountId: query.clientId }
                    : { accountId: '__none__' })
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
    async getStock(actor, stockId) {
        const stock = await this.stocks.findOne({ stockId }).lean();
        if (!stock)
            throw new common_1.NotFoundException('Stock not found');
        const admin = (0, roles_1.roleOf)(actor) === 'ADMIN';
        const holding = await this.stockHoldings
            .findOne({ stockId, accountId: actor.accountId })
            .lean();
        if (!admin && stock.status !== 'ACTIVE' && !holding)
            throw new common_1.NotFoundException('Stock not found');
        const related = admin
            ? await this.stockHoldings.find({ stockId }).lean()
            : [];
        return {
            stock: this.presentStock(stock),
            holding: holding ? this.presentStockHolding(holding) : null,
            holdings: related.map((row) => this.presentStockHolding(row)),
        };
    }
    async createStock(actorId, dto, ip) {
        const stockId = publicId('stk');
        try {
            const created = await this.stocks.create({
                stockId,
                symbol: dto.symbol.trim().toUpperCase(),
                companyName: dto.companyName.trim(),
                description: dto.description?.trim() ?? '',
                exchange: dto.exchange?.trim() ?? '',
                sector: dto.sector?.trim() ?? '',
                currentPrice: (0, figures_1.roundMoney)(dto.currentPrice),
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
        }
        catch (error) {
            (0, http_1.conflictFromDuplicate)(error, 'A stock with that symbol already exists.');
        }
    }
    async updateStock(actorId, stockId, dto, ip) {
        return this.withTransaction(async (session) => {
            const row = await this.stocks.findOne({ stockId }).session(session);
            if (!row)
                throw new common_1.NotFoundException('Stock not found');
            const previous = this.presentStock(row.toObject());
            if (dto.status && dto.status !== row.status) {
                if (!(0, rules_1.canTransitionStock)(row.status, dto.status)) {
                    throw new common_1.UnprocessableEntityException('That status change is not allowed.');
                }
                row.status = dto.status;
            }
            if (dto.symbol)
                row.symbol = dto.symbol.trim().toUpperCase();
            if (dto.companyName)
                row.companyName = dto.companyName.trim();
            if (typeof dto.description === 'string')
                row.description = dto.description.trim();
            if (typeof dto.exchange === 'string')
                row.exchange = dto.exchange.trim();
            if (typeof dto.sector === 'string')
                row.sector = dto.sector.trim();
            if (typeof dto.currentPrice === 'number')
                row.currentPrice = (0, figures_1.roundMoney)(dto.currentPrice);
            if (dto.currency)
                row.currency = dto.currency;
            if (typeof dto.availableQuantity === 'number')
                row.availableQuantity = dto.availableQuantity;
            row.updatedBy = actorId;
            try {
                await row.save({ session });
            }
            catch (error) {
                (0, http_1.conflictFromDuplicate)(error, 'A stock with that symbol already exists.');
            }
            const next = this.presentStock(row.toObject());
            await this.writeAudit(session, {
                actorId,
                action: dto.status && dto.status !== previous.status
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
    async listAudits(query) {
        query = this.filters(query);
        const { page, pageSize, skip } = paging(query.page, query.limit);
        const filter = {};
        if (query.type)
            filter.entityType = query.type;
        if (query.clientId)
            filter.entityId = query.clientId;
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
    async planEffect(session, clientId, dto, reverse) {
        const amount = (0, figures_1.roundMoney)(dto.amount);
        if (!(amount > 0))
            throw new common_1.UnprocessableEntityException('Enter an amount greater than zero.');
        if ((dto.currency ?? 'GBP') !== 'GBP') {
            throw new common_1.UnprocessableEntityException('Record this amount in GBP. The account balance is held in GBP.');
        }
        const type = dto.type;
        if (type === 'DEPOSIT' ||
            type === 'DIVIDEND' ||
            type === 'INTEREST' ||
            type === 'REFUND') {
            return { cash: amount };
        }
        if (type === 'WITHDRAWAL' || type === 'FEE')
            return { cash: -amount };
        if (type === 'ADJUSTMENT') {
            if (dto.direction !== 'credit' && dto.direction !== 'debit') {
                throw new common_1.UnprocessableEntityException('Choose credit or debit for an adjustment.');
            }
            return { cash: dto.direction === 'credit' ? amount : -amount };
        }
        if (type === 'INVESTMENT_PURCHASE' || type === 'INVESTMENT_SALE') {
            if (dto.stockId) {
                const stock = await this.stocks
                    .findOne({ stockId: dto.stockId })
                    .session(session);
                if (!stock)
                    throw new common_1.NotFoundException('Stock not found');
                if (!reverse && stock.status !== 'ACTIVE') {
                    throw new common_1.UnprocessableEntityException('That stock is not available.');
                }
                const units = dto.units ??
                    (stock.currentPrice > 0
                        ? roundUnits(amount / stock.currentPrice)
                        : 0);
                if (!(units > 0))
                    throw new common_1.UnprocessableEntityException('Enter the number of units.');
                const buying = type === 'INVESTMENT_PURCHASE';
                return {
                    cash: buying ? -amount : amount,
                    stockId: stock.stockId,
                    stockUnits: buying ? units : -units,
                    stockAmount: buying ? amount : -amount,
                };
            }
            if (!dto.investmentId)
                throw new common_1.UnprocessableEntityException('Choose an investment or a stock.');
            const investment = await this.findInvestment(dto.investmentId, clientId, session);
            const buying = type === 'INVESTMENT_PURCHASE';
            return {
                cash: buying ? -amount : amount,
                investmentKey: investment.key,
                investmentDelta: buying ? amount : -amount,
            };
        }
        if (type === 'BOND_PURCHASE' || type === 'BOND_MATURITY') {
            if (!dto.bondId)
                throw new common_1.UnprocessableEntityException('Choose a bond.');
            const bond = await this.bonds
                .findOne({ bondId: dto.bondId })
                .session(session);
            if (!bond)
                throw new common_1.NotFoundException('Bond not found');
            if (!reverse && type === 'BOND_PURCHASE' && bond.status !== 'ACTIVE') {
                throw new common_1.UnprocessableEntityException('That bond is not available to purchase.');
            }
            if (!reverse &&
                type === 'BOND_PURCHASE' &&
                amount < bond.minimumInvestment) {
                throw new common_1.UnprocessableEntityException('The amount is below the minimum investment for this bond.');
            }
            const units = dto.units ??
                (bond.faceValue > 0 ? roundUnits(amount / bond.faceValue) : 0);
            if (!(units > 0))
                throw new common_1.UnprocessableEntityException('Enter the number of units.');
            const buying = type === 'BOND_PURCHASE';
            return {
                cash: buying ? -amount : amount,
                bondId: bond.bondId,
                bondUnits: buying ? units : -units,
                bondAmount: buying ? amount : -amount,
            };
        }
        throw new common_1.UnprocessableEntityException('Choose a valid transaction type.');
    }
    effectFromRow(row) {
        const type = (row.type || 'ADJUSTMENT');
        const cash = (0, figures_1.roundMoney)(row.amount);
        if (row.type === 'ADJUSTMENT' &&
            row.method === BOOK_ADJUSTMENT &&
            row.relatedInvestmentId) {
            return {
                cash,
                investmentKey: row.relatedInvestmentId,
                investmentDelta: (0, figures_1.roundMoney)(-cash),
            };
        }
        const units = row.units ?? 0;
        if (!row.type && row.title.startsWith('Transfer ')) {
            const product = figures_1.PRODUCTS.find((item) => row.investment === item.name || row.title.endsWith(item.name));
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
                investmentDelta: type === 'INVESTMENT_PURCHASE' ? Math.abs(cash) : -Math.abs(cash),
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
    async applyEffect(session, clientId, effect, actorId, reverse = false) {
        const sign = reverse ? -1 : 1;
        const cash = (0, figures_1.roundMoney)(effect.cash * sign);
        if (cash < 0) {
            const updated = await this.accounts.findOneAndUpdate({ accountId: clientId, availableCash: { $gte: (0, figures_1.roundMoney)(-cash) } }, { $inc: { availableCash: cash } }, { session, returnDocument: 'after' });
            if (!updated) {
                const message = 'The client does not have enough available cash for this transaction.';
                await this.notifyBlocked(clientId, message);
                throw new common_1.UnprocessableEntityException({
                    statusCode: 422,
                    code: 'INSUFFICIENT_CASH',
                    message,
                });
            }
        }
        else if (cash > 0) {
            const updated = await this.accounts.findOneAndUpdate({ accountId: clientId }, { $inc: { availableCash: cash } }, { session, returnDocument: 'after' });
            if (!updated)
                throw new common_1.NotFoundException('Client not found');
        }
        if (effect.investmentKey && effect.investmentDelta) {
            const delta = (0, figures_1.roundMoney)(effect.investmentDelta * sign);
            if (delta < 0) {
                const moved = await this.investments.findOneAndUpdate({
                    accountId: clientId,
                    key: effect.investmentKey,
                    currentValue: { $gte: (0, figures_1.roundMoney)(-delta) },
                }, { $inc: { invested: delta, currentValue: delta } }, { session });
                if (!moved) {
                    throw new common_1.UnprocessableEntityException('That amount is above the value recorded on the investment.');
                }
            }
            else if (delta > 0) {
                await this.investments.updateOne({ accountId: clientId, key: effect.investmentKey }, { $inc: { invested: delta, currentValue: delta } }, { session });
            }
        }
        if (effect.bondId && effect.bondUnits) {
            await this.applyBond(session, clientId, effect.bondId, effect.bondUnits * sign, (0, figures_1.roundMoney)((effect.bondAmount ?? 0) * sign), actorId, reverse);
        }
        if (effect.stockId && effect.stockUnits) {
            await this.applyStock(session, clientId, effect.stockId, effect.stockUnits * sign, (0, figures_1.roundMoney)((effect.stockAmount ?? 0) * sign), actorId);
        }
    }
    async applyBond(session, clientId, bondId, units, amount, actorId, reverse) {
        const buying = units > 0;
        const bond = await this.bonds.findOneAndUpdate(buying
            ? {
                bondId,
                status: reverse ? { $exists: true } : 'ACTIVE',
                remainingUnits: { $gte: units },
            }
            : { bondId }, { $inc: { remainingUnits: -units } }, { session, returnDocument: 'after' });
        if (!bond)
            throw new common_1.UnprocessableEntityException('That bond does not have enough units available.');
        if (buying) {
            const existing = await this.bondHoldings
                .findOne({ accountId: clientId, bondId })
                .session(session);
            if (existing) {
                existing.units = roundUnits(existing.units + units);
                existing.amount = (0, figures_1.roundMoney)(existing.amount + amount);
                existing.status = 'ACTIVE';
                await existing.save({ session });
            }
            else {
                await this.bondHoldings.create([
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
                ], { session });
            }
            return;
        }
        const existing = await this.bondHoldings
            .findOne({ accountId: clientId, bondId })
            .session(session);
        if (!existing || existing.units < roundUnits(-units)) {
            throw new common_1.UnprocessableEntityException('The client does not hold enough of that bond.');
        }
        existing.units = roundUnits(existing.units + units);
        existing.amount = (0, figures_1.roundMoney)(Math.max(0, existing.amount + amount));
        if (existing.units <= 0) {
            existing.units = 0;
            existing.amount = 0;
            existing.status = 'CLOSED';
        }
        await existing.save({ session });
    }
    async applyStock(session, clientId, stockId, units, amount, actorId) {
        const buying = units > 0;
        const stock = await this.stocks.findOneAndUpdate(buying ? { stockId, availableQuantity: { $gte: units } } : { stockId }, { $inc: { availableQuantity: roundUnits(-units) } }, { session, returnDocument: 'after' });
        if (!stock) {
            const exists = await this.stocks.exists({ stockId }).session(session);
            if (!exists)
                throw new common_1.NotFoundException('Stock not found');
            throw new common_1.UnprocessableEntityException('That stock does not have enough quantity available.');
        }
        const existing = await this.stockHoldings
            .findOne({ accountId: clientId, stockId })
            .session(session);
        if (buying) {
            if (existing) {
                existing.units = roundUnits(existing.units + units);
                existing.amount = (0, figures_1.roundMoney)(existing.amount + amount);
                existing.status = 'ACTIVE';
                await existing.save({ session });
            }
            else {
                await this.stockHoldings.create([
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
                ], { session });
            }
            return;
        }
        if (!existing || existing.units < roundUnits(-units)) {
            throw new common_1.UnprocessableEntityException('The client does not hold enough of that stock.');
        }
        existing.units = roundUnits(existing.units + units);
        existing.amount = (0, figures_1.roundMoney)(Math.max(0, existing.amount + amount));
        if (existing.units <= 0) {
            existing.units = 0;
            existing.amount = 0;
            existing.status = 'CLOSED';
        }
        await existing.save({ session });
    }
    async nextReference(session, clientId, type) {
        if (type === 'DEPOSIT' || type === 'WITHDRAWAL') {
            const field = type === 'DEPOSIT' ? 'nextDepositRef' : 'nextWithdrawalRef';
            const prefix = type === 'DEPOSIT' ? 'DEP' : 'WDR';
            const previous = await this.accounts.findOneAndUpdate({ accountId: clientId }, { $inc: { [field]: 1 } }, { session, returnDocument: 'before' });
            if (!previous)
                throw new common_1.NotFoundException('Client not found');
            const sequence = type === 'DEPOSIT'
                ? previous.nextDepositRef
                : previous.nextWithdrawalRef;
            return `${prefix}-${sequence}`;
        }
        return `${(TITLES[type] ?? 'TX').slice(0, 3).toUpperCase()}-${(0, node_crypto_1.randomBytes)(4).toString('hex').toUpperCase()}`;
    }
    async balanceOf(session, accountId) {
        const account = await this.accounts
            .findOne({ accountId })
            .session(session)
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Client not found');
        const investments = await this.investments
            .find({ accountId })
            .select('currentValue profit')
            .session(session)
            .lean();
        return (0, figures_1.summarise)(account.availableCash, investments).currentBalance;
    }
    async requireClient(accountId, session) {
        const query = this.accounts.findOne({ accountId, role: { $ne: 'ADMIN' } });
        if (session)
            query.session(session);
        const client = await query;
        if (!client)
            throw new common_1.NotFoundException('Client not found');
        return client;
    }
    async findInvestment(id, clientId, session) {
        const parts = id.split(':');
        const or = [{ investmentId: id }, { key: id }];
        if (parts.length === 2)
            or.push({ accountId: parts[0], key: parts[1] });
        const filter = clientId
            ? { accountId: clientId, $or: or }
            : { $or: or };
        const query = this.investments.find(filter).limit(2);
        if (session)
            query.session(session);
        const rows = await query;
        if (rows.length === 1)
            return rows[0];
        if (rows.length === 0)
            throw new common_1.NotFoundException('Investment not found');
        throw new common_1.UnprocessableEntityException('That investment id matches more than one client.');
    }
    async clientNames(ids) {
        const unique = [...new Set(ids.filter(Boolean))];
        const rows = unique.length
            ? await this.accounts.find({ accountId: { $in: unique } }).lean()
            : [];
        return new Map(rows.map((row) => [row.accountId, this.displayName(row)]));
    }
    displayName(account) {
        return [account.title, account.firstName, account.lastName]
            .filter(Boolean)
            .join(' ');
    }
    presentAdministrator(account) {
        return {
            accountId: account.accountId,
            name: this.displayName(account),
            email: account.email,
            role: (0, roles_1.roleOf)(account),
            status: account.status,
        };
    }
    presentClient(account, investments) {
        return {
            accountId: account.accountId,
            role: (0, roles_1.roleOf)(account),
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
            summary: (0, figures_1.summarise)(account.availableCash, investments),
        };
    }
    presentInvestment(row) {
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
    presentTransaction(row, names) {
        const created = row.createdAt;
        return {
            transactionId: row.transactionId || row.reference,
            reference: row.reference,
            clientId: row.clientId || row.accountId,
            clientName: names.get(row.accountId) ?? row.accountId,
            type: row.type ||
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
    presentBond(row) {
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
    presentBondHolding(row) {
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
    presentStock(row) {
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
    presentStockHolding(row) {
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
    async activity() {
        const since = new Date();
        since.setUTCDate(since.getUTCDate() - 30);
        const rows = await this.transactions
            .find({
            createdAt: { $gte: since },
            status: { $in: ['COMPLETED', 'Completed'] },
        })
            .select('sortKey amount')
            .lean();
        const totals = new Map();
        for (const row of rows) {
            totals.set(row.sortKey, (0, figures_1.roundMoney)((totals.get(row.sortKey) ?? 0) + row.amount));
        }
        return [...totals.entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([sortKey, value]) => ({ label: sortKey.slice(5), value }));
    }
    async writeAudit(session, input) {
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
        if (session)
            await this.audits.create([doc], { session });
        else
            await this.audits.create(doc);
    }
    transactionFilter(id, clientId) {
        const filter = {
            $or: [{ reference: id }, { transactionId: id }],
        };
        if (clientId)
            filter.accountId = clientId;
        return filter;
    }
    singleTransaction(rows) {
        if (rows.length > 1) {
            throw new common_1.ConflictException('More than one transaction uses that reference. Include the client id.');
        }
        const row = rows[0];
        if (!row)
            throw new common_1.NotFoundException('Transaction not found');
        return row;
    }
    filters(query) {
        return {
            q: (0, http_1.textField)(query.q, 120),
            status: (0, http_1.textField)(query.status, 40),
            type: (0, http_1.textField)(query.type, 40),
            clientId: (0, http_1.textField)(query.clientId, 40),
            page: (0, http_1.textField)(query.page, 8),
            limit: (0, http_1.textField)(query.limit, 8),
            skip: (0, http_1.textField)(query.skip, 12),
        };
    }
    async assertCanAssign(account) {
        const block = (0, rules_1.assignmentBlockReason)(account);
        if (!block)
            return;
        await this.notifyBlocked(account.accountId, block.message);
        throw new common_1.UnprocessableEntityException({
            statusCode: 422,
            code: block.code,
            message: block.message,
        });
    }
    async notifyBlocked(clientId, message) {
        await this.alerts.notify({
            key: `blocked-${clientId}-${Date.now()}-${(0, node_crypto_1.randomBytes)(3).toString('hex')}`,
            title: 'Assignment blocked',
            body: `An assignment for client ${clientId} was blocked. ${message}`,
            href: '/admin/clients',
        });
    }
    async recordInvestmentPurchase(session, actorId, row, amount, reference) {
        const balanceAfter = await this.balanceOf(session, row.accountId);
        const stamp = (0, figures_1.todayStamp)();
        const mask = (0, figures_1.cashMask)(row.accountId);
        await this.transactions.create([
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
                amount: (0, figures_1.roundMoney)(-amount),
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
        ], { session });
        await this.writeAudit(session, {
            actorId,
            action: 'TRANSACTION_CREATED',
            entityType: 'TRANSACTION',
            entityId: reference,
            previousValue: null,
            newValue: {
                clientId: row.accountId,
                type: 'INVESTMENT_PURCHASE',
                amount: (0, figures_1.roundMoney)(-amount),
                status: 'COMPLETED',
                investmentId: row.key,
            },
            ip: '',
            description: `Investment purchase ${reference} for client ${row.accountId}`,
        });
    }
    async recordBookAdjustment(session, actorId, row, bookDelta, previousAmount) {
        const cashDelta = (0, figures_1.roundMoney)(-bookDelta);
        if (bookDelta > 0) {
            const debited = await this.accounts.findOneAndUpdate({ accountId: row.accountId, availableCash: { $gte: bookDelta } }, { $inc: { availableCash: cashDelta } }, { session, returnDocument: 'after' });
            if (!debited) {
                const message = 'The client does not have enough available cash for this investment.';
                await this.notifyBlocked(row.accountId, message);
                const fresh = await this.accounts
                    .findOne({ accountId: row.accountId })
                    .select('availableCash')
                    .session(session)
                    .lean();
                throw new common_1.UnprocessableEntityException({
                    statusCode: 422,
                    code: 'INSUFFICIENT_CASH',
                    message,
                    availableCash: fresh?.availableCash ?? 0,
                });
            }
        }
        else {
            const credited = await this.accounts.findOneAndUpdate({ accountId: row.accountId }, { $inc: { availableCash: cashDelta } }, { session, returnDocument: 'after' });
            if (!credited)
                throw new common_1.NotFoundException('Client not found');
        }
        const reference = `ADJ-${(0, node_crypto_1.randomBytes)(4).toString('hex').toUpperCase()}`;
        const balanceAfter = await this.balanceOf(session, row.accountId);
        const stamp = (0, figures_1.todayStamp)();
        const mask = (0, figures_1.cashMask)(row.accountId);
        const nextAmount = (0, figures_1.roundMoney)(previousAmount + bookDelta);
        await this.transactions.create([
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
        ], { session });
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
    async touchAdminLock(session) {
        const locks = this.connection.collection('admin_locks');
        await locks.updateOne({ _id: 'administrators' }, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
        await locks.updateOne({ _id: 'administrators' }, { $set: { touchedAt: new Date() } }, { session });
    }
    async withTransaction(work) {
        const session = await this.connection.startSession();
        try {
            session.startTransaction();
            const result = await work(session);
            await session.commitTransaction();
            return result;
        }
        catch (error) {
            await session.abortTransaction().catch(() => undefined);
            throw error;
        }
        finally {
            await session.endSession();
        }
    }
    assertDateOrder(start, end) {
        if (start && end && end < start) {
            throw new common_1.UnprocessableEntityException('The end date must be on or after the start date.');
        }
    }
};
exports.AdminService = AdminService;
exports.AdminService = AdminService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectConnection)()),
    __param(2, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(3, (0, mongoose_1.InjectModel)(schemas_1.Investment.name)),
    __param(4, (0, mongoose_1.InjectModel)(schemas_1.Transaction.name)),
    __param(5, (0, mongoose_1.InjectModel)(schemas_1.Bond.name)),
    __param(6, (0, mongoose_1.InjectModel)(schemas_1.BondHolding.name)),
    __param(7, (0, mongoose_1.InjectModel)(schemas_1.Stock.name)),
    __param(8, (0, mongoose_1.InjectModel)(schemas_1.StockHolding.name)),
    __param(9, (0, mongoose_1.InjectModel)(schemas_1.AuditLog.name)),
    __metadata("design:paramtypes", [mongoose_2.Connection,
        auth_service_1.AuthService,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        kyc_service_1.KycService,
        admin_notify_service_1.AdminNotifyService])
], AdminService);
function ledgerWindow(query) {
    return (0, http_1.pageWindow)(query.page, query.limit, query.skip, {
        defaultLimit: 100,
        maxLimit: 500,
    });
}
function paging(page, limit) {
    const parsedLimit = Number(limit);
    const parsedPage = Number(page);
    const pageSize = Math.min(100, Math.max(1, Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.floor(parsedLimit)
        : 20));
    const current = Math.min(10_000, Math.max(1, Number.isFinite(parsedPage) && parsedPage > 0
        ? Math.floor(parsedPage)
        : 1));
    return { page: current, pageSize, skip: (current - 1) * pageSize };
}
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function publicId(prefix) {
    return `${prefix}-${(0, node_crypto_1.randomBytes)(6).toString('hex')}`;
}
function canonicalStatus(status) {
    if (status === 'Completed')
        return 'COMPLETED';
    return status;
}
function roundUnits(value) {
    return Math.round((value + Number.EPSILON) * 10000) / 10000;
}
function scrub(value) {
    if (!value)
        return null;
    const copy = { ...value };
    delete copy.password;
    delete copy.passwordHash;
    delete copy.password_hash;
    return copy;
}
//# sourceMappingURL=admin.service.js.map