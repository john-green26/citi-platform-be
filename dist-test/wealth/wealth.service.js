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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WealthService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const class_validator_1 = require("class-validator");
const mongoose_2 = require("mongoose");
const figures_1 = require("./figures");
const admin_notify_service_1 = require("../auth/admin-notify.service");
const auth_service_1 = require("../auth/auth.service");
const email_change_service_1 = require("../auth/email-change.service");
const password_reset_1 = require("../auth/password-reset");
const roles_1 = require("../auth/roles");
const http_1 = require("./http");
const rules_1 = require("./rules");
const statements_1 = require("./statements");
const schemas_1 = require("./schemas");
const TITLES = ['Mr', 'Mrs', 'Ms', 'Mx', 'Dr'];
const COUNTRIES = [
    'United Kingdom',
    'United Arab Emirates',
    'India',
    'United States',
    'Ireland',
];
const CURRENCIES = ['GBP · British pound', 'EUR · Euro', 'USD · US dollar'];
let WealthService = class WealthService {
    connection;
    auth;
    accounts;
    banking;
    investments;
    transactions;
    documents;
    notifications;
    audits;
    emailChanges;
    alerts;
    constructor(connection, auth, accounts, banking, investments, transactions, documents, notifications, audits, emailChanges, alerts) {
        this.connection = connection;
        this.auth = auth;
        this.accounts = accounts;
        this.banking = banking;
        this.investments = investments;
        this.transactions = transactions;
        this.documents = documents;
        this.notifications = notifications;
        this.audits = audits;
        this.emailChanges = emailChanges;
        this.alerts = alerts;
    }
    health() {
        return { ok: true, storage: 'mongodb', product: 'Citi Prime Brokerage' };
    }
    async bootstrap(accountId) {
        const [raw, account, banking, portfolio, transactions, documents, notifications,] = await Promise.all([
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
                mfa: (0, password_reset_1.mfaStatus)({ enrolled: Boolean(raw.mfaEnabled) }),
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
    async getAccount(accountId) {
        const account = await this.account(accountId);
        const investments = await this.investments
            .find({ accountId })
            .select('currentValue profit')
            .lean();
        return this.presentAccount(account, investments);
    }
    async updateAccount(accountId, input, ip = '') {
        const patch = {};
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
        ];
        for (const field of fields) {
            const value = input[field];
            if (typeof value === 'string')
                patch[field] = value.trim();
        }
        if ('firstName' in patch && !patch.firstName) {
            throw new common_1.BadRequestException('Enter a first name.');
        }
        if (patch.title && !TITLES.includes(patch.title)) {
            throw new common_1.BadRequestException('Choose a title from the list.');
        }
        if (patch.country && !COUNTRIES.includes(patch.country)) {
            throw new common_1.BadRequestException('Choose a country from the list.');
        }
        if (patch.dateOfBirth) {
            patch.dateOfBirth = (0, http_1.parseDay)(patch.dateOfBirth, 'a date of birth');
            const time = Date.parse(`${patch.dateOfBirth}T00:00:00Z`);
            const year = Number(patch.dateOfBirth.slice(0, 4));
            if (time > Date.now() || year < 1900) {
                throw new common_1.UnprocessableEntityException('Enter a valid date of birth.');
            }
        }
        const requestedEmail = patch.email;
        delete patch.email;
        const before = await this.account(accountId);
        if (requestedEmail && requestedEmail !== before.email) {
            if (!(0, class_validator_1.isEmail)(requestedEmail)) {
                throw new common_1.BadRequestException('Enter a valid email address.');
            }
        }
        if (Object.keys(patch).length > 0) {
            try {
                await this.accounts.updateOne({ accountId }, patch);
            }
            catch (error) {
                if (isDuplicateKey(error)) {
                    throw new common_1.BadRequestException('An account with that email already exists.');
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
        let emailStatus = 'unchanged';
        if (requestedEmail && requestedEmail !== before.email) {
            const pending = await this.emailChanges.request(accountId, requestedEmail, ip);
            emailStatus = pending.pendingEmail ? 'verification-sent' : 'unchanged';
        }
        return {
            status: 'Updated',
            reference: emailStatus === 'verification-sent'
                ? 'Verification email sent. Your login email is unchanged until you confirm it.'
                : 'Profile updated',
            emailStatus,
            account: await this.getAccount(accountId),
        };
    }
    async getBanking(accountId) {
        const record = await this.banking.findOne({ accountId }).lean();
        if (!record)
            throw new common_1.NotFoundException('Banking details not found');
        return this.presentBanking(record);
    }
    async updateBanking(accountId, input) {
        const patch = {};
        for (const field of [
            'bankName',
            'accountHolder',
            'accountNumberMasked',
            'sortCodeMasked',
            'currency',
        ]) {
            const value = input[field];
            if (typeof value === 'string')
                patch[field] = value.trim();
        }
        if (patch.currency && !CURRENCIES.includes(patch.currency)) {
            throw new common_1.BadRequestException('Choose an account currency from the list.');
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
    async portfolio(accountId) {
        const account = await this.account(accountId);
        const investments = await this.investments.find({ accountId }).lean();
        const summary = (0, figures_1.summarise)(account.availableCash, investments);
        const history = await this.transactions
            .find({ accountId })
            .select('sortKey balanceAfter')
            .lean();
        const mask = (0, figures_1.cashMask)(account.accountId);
        return {
            summary,
            investments: investments.map((item) => this.presentInvestment(item, summary)),
            allocation: (0, figures_1.buildAllocation)(account.availableCash, investments),
            allocationScope: figures_1.ALLOCATION_SCOPE,
            performance: (0, figures_1.buildPerformance)(history),
            cashAccount: {
                label: `Cash account · GBP · ${mask}`,
                mask,
                availableCash: summary.availableCash,
            },
        };
    }
    async listTransactions(accountId, scope, window) {
        const query = { accountId };
        if (scope === 'recent')
            query.recent = true;
        if (scope === 'deposits')
            query.deposit = true;
        if (scope === 'funding')
            query.funding = true;
        let cursor = this.transactions
            .find(query)
            .sort({ sortKey: -1, createdAt: -1 });
        if (window) {
            const frame = (0, http_1.pageWindow)(undefined, window.limit, window.skip, {
                defaultLimit: 100,
                maxLimit: 500,
            });
            cursor = cursor.skip(frame.skip).limit(frame.pageSize);
        }
        const rows = await cursor.lean();
        return rows.map((row) => this.presentTransaction(row));
    }
    async getTransaction(accountId, reference) {
        const row = await this.transactions
            .findOne({ accountId, reference })
            .lean();
        if (!row)
            throw new common_1.NotFoundException('Transaction not found');
        return this.presentTransaction(row);
    }
    async createDeposit(accountId, amount) {
        await this.assertAdministrator(accountId);
        const value = this.parseAmount(amount);
        return this.withTransaction(async (session) => {
            const previous = await this.accounts.findOneAndUpdate({ accountId }, { $inc: { availableCash: value, nextDepositRef: 1 } }, { session, returnDocument: 'before' });
            if (!previous)
                throw new common_1.NotFoundException('Account not found');
            const reference = `DEP-${previous.nextDepositRef}`;
            const balanceAfter = await this.totalBalance(accountId, session);
            const stamp = (0, figures_1.todayStamp)();
            const mask = (0, figures_1.cashMask)(accountId);
            const [created] = await this.transactions.create([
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
            ], { session });
            await this.notifications.create([
                {
                    accountId,
                    key: `deposit-${reference}`,
                    title: 'Deposit completed',
                    body: `${this.pounds(value)} has been added to your available cash.`,
                    read: false,
                    href: '/funding',
                },
            ], { session });
            const fresh = await this.account(accountId, session);
            await this.recordAudit(accountId, 'TRANSACTION_CREATED', reference, { availableCash: previous.availableCash }, {
                availableCash: fresh.availableCash,
                amount: value,
                type: 'DEPOSIT',
                status: 'COMPLETED',
            }, `Deposit ${reference} recorded`, session);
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
    async createWithdrawal(accountId, amount) {
        await this.assertAdministrator(accountId);
        const value = this.parseAmount(amount);
        return this.withTransaction(async (session) => {
            const previous = await this.accounts.findOneAndUpdate({ accountId, availableCash: { $gte: value } }, { $inc: { availableCash: -value, nextWithdrawalRef: 1 } }, { session, returnDocument: 'before' });
            if (!previous) {
                const account = await this.account(accountId, session);
                throw new common_1.BadRequestException({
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
            const stamp = (0, figures_1.todayStamp)();
            const mask = (0, figures_1.cashMask)(accountId);
            const [created] = await this.transactions.create([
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
            ], { session });
            await this.notifications.create([
                {
                    accountId,
                    key: `withdrawal-${reference}`,
                    title: 'Withdrawal completed',
                    body: `${this.pounds(value)} has been taken from your available cash.`,
                    read: false,
                    href: '/funding',
                },
            ], { session });
            const fresh = await this.account(accountId, session);
            await this.recordAudit(accountId, 'TRANSACTION_CREATED', reference, { availableCash: previous.availableCash }, {
                availableCash: fresh.availableCash,
                amount: -value,
                type: 'WITHDRAWAL',
                status: 'COMPLETED',
            }, `Withdrawal ${reference} recorded`, session);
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
    async transfer(accountId, key, amount, direction) {
        const product = (0, figures_1.productByKey)(key);
        if (!product)
            throw new common_1.NotFoundException('Account not found');
        await this.assertAdministrator(accountId);
        const value = this.parseAmount(amount);
        return this.withTransaction(async (session) => {
            const investment = await this.investments
                .findOne({ accountId, key })
                .session(session)
                .lean();
            if (!investment)
                throw new common_1.NotFoundException('Account not found');
            if (direction === 'in') {
                const debited = await this.accounts.findOneAndUpdate({ accountId, availableCash: { $gte: value } }, { $inc: { availableCash: -value, nextTransferRef: 1 } }, { session, returnDocument: 'before' });
                if (!debited) {
                    const account = await this.account(accountId, session);
                    throw new common_1.BadRequestException({
                        code: 'INSUFFICIENT_CASH',
                        message: `You have ${this.pounds(account.availableCash)} available. Choose a lower amount.`,
                        availableCash: account.availableCash,
                    });
                }
                await this.investments.updateOne({ accountId, key }, { $inc: { invested: value, currentValue: value } }, { session });
                return this.recordTransfer(session, accountId, debited.nextTransferRef, product.key, product.name, -value, `Transfer to ${product.name}`, 'INVESTMENT_PURCHASE');
            }
            const moved = await this.investments.findOneAndUpdate({ accountId, key, currentValue: { $gte: value } }, { $inc: { invested: -value, currentValue: -value } }, { session, returnDocument: 'before' });
            if (!moved) {
                throw new common_1.BadRequestException('That amount is above the balance recorded on this account.');
            }
            const debited = await this.accounts.findOneAndUpdate({ accountId }, { $inc: { availableCash: value, nextTransferRef: 1 } }, { session, returnDocument: 'before' });
            if (!debited)
                throw new common_1.NotFoundException('Account not found');
            return this.recordTransfer(session, accountId, debited.nextTransferRef, product.key, product.name, value, `Transfer from ${product.name}`, 'INVESTMENT_SALE');
        });
    }
    async listDocuments(accountId) {
        const rows = await this.documents.find({ accountId }).lean();
        return rows.map((row) => ({
            slug: row.slug,
            title: row.title,
            subtitle: row.subtitle,
            category: row.category,
        }));
    }
    async getDocument(accountId, slug) {
        const row = await this.documents.findOne({ accountId, slug }).lean();
        if (!row)
            throw new common_1.NotFoundException('Document not found');
        const account = await this.account(accountId);
        const investments = await this.investments.find({ accountId }).lean();
        const summary = (0, figures_1.summarise)(account.availableCash, investments);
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
            disclaimer: 'Prepared from the balances recorded on your account. These are your own records, not live market prices.',
            category: row.category,
            subtitle: row.subtitle,
        };
    }
    async statement(accountId, slug) {
        const account = await this.account(accountId);
        const stored = slug === 'statement'
            ? null
            : await this.documents.findOne({ accountId, slug }).lean();
        if (slug !== 'statement' && !stored) {
            throw new common_1.NotFoundException('Document not found');
        }
        const investments = await this.investments.find({ accountId }).lean();
        const rows = await this.transactions
            .find({ accountId })
            .sort({ sortKey: -1, createdAt: -1 })
            .limit(200)
            .lean();
        const summary = (0, figures_1.summarise)(account.availableCash, investments);
        const presented = this.presentAccount(account, investments);
        const generatedAt = new Date();
        const input = {
            title: stored?.title ?? 'Account statement',
            period: stored?.period ??
                `All recorded activity to ${(0, figures_1.todayStamp)(generatedAt).sortKey}`,
            holder: presented.displayName,
            accountId,
            membership: account.membership,
            baseCurrency: account.baseCurrency,
            generatedAt,
            summary,
            holdings: investments.map((item) => ({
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
            disclaimer: 'Prepared from the balances recorded on your account. These are your own records, not live market prices.',
        };
        return {
            filename: (0, statements_1.statementFileName)(stored?.slug ?? 'statement', accountId, generatedAt),
            bytes: (0, statements_1.statementPdf)(input),
        };
    }
    async listRequests(accountId) {
        const rows = await this.transactions
            .find({ accountId, status: 'PENDING' })
            .sort({ createdAt: -1 })
            .lean();
        return rows.map((row) => this.presentRequest(row));
    }
    requestFunding() {
        throw new common_1.ForbiddenException(rules_1.CLIENT_LEDGER_FORBIDDEN);
    }
    requestAllocation() {
        throw new common_1.ForbiddenException(rules_1.CLIENT_LEDGER_FORBIDDEN);
    }
    cancelRequest() {
        throw new common_1.ForbiddenException(rules_1.CLIENT_LEDGER_FORBIDDEN);
    }
    presentRequest(row) {
        const created = row.createdAt;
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
    async listNotifications(accountId) {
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
    async markNotificationsRead(accountId) {
        await this.notifications.updateMany({ accountId }, { read: true });
        return this.listNotifications(accountId);
    }
    async setPassword(accountId, password, confirm, keepToken, ip = '') {
        if (password.length > 72) {
            throw new common_1.BadRequestException('Use a password of 72 characters or fewer.');
        }
        if (!(0, rules_1.isPasswordAcceptable)((0, rules_1.checkPassword)(password, confirm))) {
            throw new common_1.BadRequestException('Your password should include 8+ characters, an uppercase letter, a lowercase letter, and a number or symbol.');
        }
        const passwordHash = await bcryptjs_1.default.hash(password, 12);
        await this.accounts.updateOne({ accountId }, { passwordHash, passwordUpdated: true });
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
            description: 'Password changed. Every other session for this account was signed out.',
        });
        await this.alerts.notify({
            key: `password-${accountId}-${Date.now()}`,
            title: 'Password changed',
            body: `Account ${accountId} changed their password. Other sessions were signed out.`,
            href: '/admin/clients',
        });
        return { status: 'Updated', reference: 'Security updated' };
    }
    async recordTransfer(session, accountId, sequence, investmentKey, investmentName, signedAmount, title, type) {
        const reference = `TRF-${sequence}`;
        const balanceAfter = await this.totalBalance(accountId, session);
        const stamp = (0, figures_1.todayStamp)();
        const mask = (0, figures_1.cashMask)(accountId);
        const [created] = await this.transactions.create([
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
        ], { session });
        const fresh = await this.account(accountId, session);
        await this.recordAudit(accountId, 'TRANSACTION_CREATED', reference, null, {
            amount: signedAmount,
            type,
            status: 'COMPLETED',
            investment: investmentName,
        }, `${title} ${reference}`, session);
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
    async totalBalance(accountId, session) {
        const account = await this.account(accountId, session);
        const investments = await this.investments
            .find({ accountId })
            .select('currentValue profit')
            .session(session ?? null)
            .lean();
        return (0, figures_1.summarise)(account.availableCash, investments).currentBalance;
    }
    async assertAdministrator(accountId) {
        const account = await this.accounts
            .findOne({ accountId })
            .select('role')
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if ((0, roles_1.roleOf)(account) !== 'ADMIN') {
            throw new common_1.ForbiddenException(rules_1.CLIENT_LEDGER_FORBIDDEN);
        }
    }
    async account(accountId, session) {
        const record = await this.accounts
            .findOne({ accountId })
            .session(session ?? null)
            .lean();
        if (!record)
            throw new common_1.NotFoundException('Account not found');
        return record;
    }
    parseAmount(amount) {
        const value = (0, figures_1.roundMoney)(amount);
        if (!Number.isFinite(value) || value <= 0) {
            throw new common_1.BadRequestException('Enter an amount greater than zero.');
        }
        return value;
    }
    profileSnapshot(account) {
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
    async recordAudit(actorId, action, entityId, previousValue, newValue, description, session) {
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
        if (session)
            await this.audits.create([doc], { session });
        else
            await this.audits.create(doc);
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
    pounds(amount) {
        return `£${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    presentAccount(account, investments) {
        const displayName = [account.title, account.firstName, account.lastName]
            .filter(Boolean)
            .join(' ');
        const shortName = [account.firstName, account.lastName]
            .filter(Boolean)
            .join(' ');
        const initials = `${account.firstName.charAt(0)}${account.lastName.charAt(0)}`.toUpperCase();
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
            role: (0, roles_1.roleOf)(account),
            dateOfBirth: account.dateOfBirth ?? '',
            summary: (0, figures_1.summarise)(account.availableCash, investments),
            passwordUpdated: Boolean(account.passwordUpdated),
            titles: TITLES,
            countries: COUNTRIES,
            currencies: CURRENCIES,
        };
    }
    presentBanking(record) {
        return {
            bankName: record.bankName,
            accountHolder: record.accountHolder,
            accountNumberMasked: record.accountNumberMasked,
            sortCodeMasked: record.sortCodeMasked,
            currency: record.currency,
            currencies: CURRENCIES,
        };
    }
    presentInvestment(item, summary) {
        const bucket = (0, figures_1.canonicalBucket)(item);
        const short = bucket.key === 'trading'
            ? 'Trading'
            : bucket.key === 'bonds'
                ? 'Bonds'
                : bucket.key === 'deposits'
                    ? 'Term deposit'
                    : item.name;
        const weights = (0, figures_1.holdingWeights)(item.currentValue, summary.activelyInvested, summary.currentBalance);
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
    presentTransaction(row) {
        return {
            reference: row.reference,
            title: row.title,
            account: row.account,
            investment: row.investment,
            dateLabel: row.dateLabel,
            status: row.status === 'COMPLETED'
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
};
exports.WealthService = WealthService;
exports.WealthService = WealthService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectConnection)()),
    __param(2, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(3, (0, mongoose_1.InjectModel)(schemas_1.Banking.name)),
    __param(4, (0, mongoose_1.InjectModel)(schemas_1.Investment.name)),
    __param(5, (0, mongoose_1.InjectModel)(schemas_1.Transaction.name)),
    __param(6, (0, mongoose_1.InjectModel)(schemas_1.AccountDocumentRecord.name)),
    __param(7, (0, mongoose_1.InjectModel)(schemas_1.Notification.name)),
    __param(8, (0, mongoose_1.InjectModel)(schemas_1.AuditLog.name)),
    __metadata("design:paramtypes", [mongoose_2.Connection,
        auth_service_1.AuthService,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        email_change_service_1.EmailChangeService,
        admin_notify_service_1.AdminNotifyService])
], WealthService);
function isDuplicateKey(error) {
    return (typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000);
}
//# sourceMappingURL=wealth.service.js.map