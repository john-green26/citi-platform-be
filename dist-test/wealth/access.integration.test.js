"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = require("node:test");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const testing_1 = require("@nestjs/testing");
const mongodb_memory_server_1 = require("mongodb-memory-server");
const smtp_server_1 = require("smtp-server");
const supertest_1 = __importDefault(require("supertest"));
const app_module_1 = require("../app.module");
const http_security_1 = require("../http-security");
const legacy_transactions_1 = require("./legacy-transactions");
const migrate_money_1 = require("./migrate-money");
const money_1 = require("./money");
const schemas_1 = require("./schemas");
const admin_service_1 = require("./admin.service");
const ADMIN_EMAIL = 'admin@platform.com';
const ADMIN_PASSWORD = 'Harbour-42';
const CLIENT_PASSWORD = 'Harbour-42';
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function record(value, label) {
    if (!isRecord(value))
        throw new Error(`${label} is not an object`);
    return value;
}
function text(value, key) {
    const field = value[key];
    if (typeof field !== 'string')
        throw new Error(`${key} is not a string`);
    return field;
}
function amountOf(value, key) {
    const field = value[key];
    if (typeof field !== 'number')
        throw new Error(`${key} is not a number`);
    return field;
}
(0, node_test_1.describe)('auth and ledger access', () => {
    let replSet;
    let app;
    let admin;
    let smtp;
    let clientSequence = 0;
    const mails = [];
    (0, node_test_1.before)(async () => {
        replSet = await mongodb_memory_server_1.MongoMemoryReplSet.create({ replSet: { count: 1 } });
        smtp = new smtp_server_1.SMTPServer({
            authOptional: true,
            disabledCommands: ['STARTTLS', 'AUTH'],
            onData(stream, session, callback) {
                const chunks = [];
                stream.on('data', (chunk) => chunks.push(chunk));
                stream.on('end', () => {
                    mails.push({
                        to: session.envelope.rcptTo.map((item) => item.address).join(','),
                        body: Buffer.concat(chunks).toString('utf8'),
                    });
                    callback();
                });
            },
        });
        await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
        const address = smtp.server.address();
        const port = typeof address === 'object' && address ? address.port : 0;
        process.env.MONGODB_URI = replSet.getUri('citi-wealth');
        process.env.ADMIN_EMAIL = ADMIN_EMAIL;
        process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
        process.env.NODE_ENV = 'test';
        process.env.MAIL_HOST = '127.0.0.1';
        process.env.MAIL_PORT = String(port);
        process.env.MAIL_SECURE = 'false';
        process.env.MAIL_FROM = 'desk@example.test';
        process.env.APP_URL = 'https://portal.example.test';
        delete process.env.COOKIE_SECURE;
        delete process.env.COOKIE_SAMESITE;
        const moduleRef = await testing_1.Test.createTestingModule({
            imports: [app_module_1.AppModule],
        }).compile();
        app = moduleRef.createNestApplication();
        (0, http_security_1.configureApp)(app);
        await app.init();
        admin = supertest_1.default.agent(app.getHttpServer());
        await admin
            .post('/api/auth/login')
            .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
            .expect(201);
    }, { timeout: 180_000 });
    (0, node_test_1.after)(async () => {
        await app?.close();
        await replSet?.stop();
        await new Promise((resolve) => smtp?.close(() => resolve()));
    });
    (0, node_test_1.it)('keeps health public and everything else signed in', async () => {
        await (0, supertest_1.default)(app.getHttpServer()).get('/api/health').expect(200);
        await (0, supertest_1.default)(app.getHttpServer()).get('/api/bootstrap').expect(401);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/register')
            .send({ email: 'new@example.com', password: CLIENT_PASSWORD })
            .expect(403);
    });
    (0, node_test_1.it)('does not return secrets from sign-in or account creation', async () => {
        const login = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
        strict_1.default.deepEqual(login.body, { signedIn: true, role: 'ADMIN' });
        const serialised = JSON.stringify(login.body);
        strict_1.default.equal(serialised.includes('passwordHash'), false);
        strict_1.default.equal(serialised.includes('Harbour'), false);
        const created = await openClient('Secret Check');
        strict_1.default.equal(created.password, undefined);
        strict_1.default.equal(created.passwordHash, undefined);
        strict_1.default.equal(created.role, 'CLIENT');
    });
    (0, node_test_1.it)('locks sign-in after repeated failures', async () => {
        const email = 'missing-person@example.com';
        for (let attempt = 0; attempt < 7; attempt += 1) {
            await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/auth/login')
                .send({ email, password: 'Wrong-pass1' })
                .expect(401);
        }
        const locked = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email, password: 'Wrong-pass1' });
        strict_1.default.equal(locked.status, 429);
        strict_1.default.deepEqual(locked.body, {
            statusCode: 429,
            message: 'Too many sign-in attempts. Try again later.',
        });
    });
    (0, node_test_1.it)('reverses an administrator cash movement on that administrator', async () => {
        const account = record((await admin.get('/api/account').expect(200)).body, 'account');
        const deposit = record((await admin
            .post('/api/funding/deposits')
            .send({ amount: 50 })
            .expect(201)).body, 'deposit');
        const reversed = await admin
            .patch(`/api/transactions/${text(deposit, 'reference')}`)
            .send({ status: 'REVERSED', clientId: text(account, 'accountId') });
        strict_1.default.equal(reversed.status, 200);
        const reversedBody = record(reversed.body, 'reversal');
        strict_1.default.equal(text(reversedBody, 'status'), 'REVERSED');
        const after = record((await admin.get('/api/account').expect(200)).body, 'account');
        const summary = record(after.summary, 'summary');
        strict_1.default.equal(amountOf(summary, 'availableCash'), 0);
    });
    (0, node_test_1.it)('stops a client from using administrator routes or another client ledger', async () => {
        const ada = await openClient('Ada Lovelace');
        const grace = await openClient('Grace Hopper');
        const adaAgent = supertest_1.default.agent(app.getHttpServer());
        await adaAgent
            .post('/api/auth/login')
            .send({ email: ada.email, password: ada.signInPassword })
            .expect(201);
        await adaAgent.get('/api/clients').expect(403);
        await adaAgent.get('/api/audit-logs').expect(403);
        await adaAgent
            .post('/api/funding/deposits')
            .send({ amount: 10 })
            .expect(403);
        await adaAgent.post('/api/transactions').send({ amount: 10 }).expect(403);
        await adaAgent
            .patch(`/api/clients/${ada.accountId}`)
            .send({ status: 'Suspended' })
            .expect(403);
        const profile = await adaAgent.patch('/api/account').send({
            role: 'ADMIN',
            firstName: 'Ada',
            street: 'x'.repeat(400),
        });
        strict_1.default.equal(profile.status, 422);
        const renamed = record((await adaAgent
            .patch('/api/account')
            .send({ role: 'ADMIN', firstName: 'Ada' })
            .expect(200)).body, 'profile');
        const renamedAccount = record(renamed.account, 'account');
        strict_1.default.equal(text(renamedAccount, 'role'), 'CLIENT');
        strict_1.default.equal(text(renamedAccount, 'firstName'), 'Ada');
        await approveKyc(ada.accountId);
        await approveKyc(grace.accountId);
        await admin
            .post('/api/transactions')
            .send({
            clientId: ada.accountId,
            type: 'DEPOSIT',
            amount: 25,
            status: 'COMPLETED',
        })
            .expect(201);
        await admin
            .post('/api/transactions')
            .send({
            clientId: grace.accountId,
            type: 'DEPOSIT',
            amount: 40,
            status: 'COMPLETED',
        })
            .expect(201);
        const adjustment = record((await admin
            .post('/api/transactions')
            .send({
            clientId: grace.accountId,
            type: 'ADJUSTMENT',
            amount: 5,
            direction: 'credit',
            status: 'COMPLETED',
        })
            .expect(201)).body, 'adjustment');
        await adaAgent
            .get(`/api/transactions/${text(adjustment, 'reference')}`)
            .expect(404);
        const own = await adaAgent.get('/api/transactions').expect(200);
        strict_1.default.ok(Array.isArray(own.body));
        const amounts = own.body
            .filter(isRecord)
            .map((row) => amountOf(row, 'amount'));
        strict_1.default.equal(amounts.includes(40), false);
        strict_1.default.equal(amounts.includes(25), true);
        const ambiguous = await admin
            .patch('/api/transactions/DEP-1001')
            .send({ status: 'REVERSED' });
        strict_1.default.equal(ambiguous.status, 409);
        const reversed = record((await admin
            .patch('/api/transactions/DEP-1001')
            .send({ status: 'REVERSED', clientId: ada.accountId })
            .expect(200)).body, 'reversal');
        strict_1.default.equal(text(reversed, 'clientId'), ada.accountId);
        strict_1.default.equal(text(reversed, 'status'), 'REVERSED');
        const adaRecord = record((await admin.get(`/api/clients/${ada.accountId}`).expect(200)).body, 'ada');
        const graceRecord = record((await admin.get(`/api/clients/${grace.accountId}`).expect(200)).body, 'grace');
        strict_1.default.equal(amountOf(record(adaRecord.client, 'ada client'), 'availableCash'), 0);
        strict_1.default.equal(amountOf(record(graceRecord.client, 'grace client'), 'availableCash'), 45);
    });
    (0, node_test_1.it)('rejects a stock purchase that the inventory cannot cover', async () => {
        const client = await openClient('Stock Buyer');
        await approveKyc(client.accountId);
        await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 100,
            status: 'COMPLETED',
        })
            .expect(201);
        const stock = record((await admin
            .post('/api/stocks')
            .send({
            symbol: 'ACME',
            companyName: 'Acme',
            currentPrice: 10,
            availableQuantity: 0,
        })
            .expect(201)).body, 'stock');
        const denied = await admin.post('/api/transactions').send({
            clientId: client.accountId,
            type: 'INVESTMENT_PURCHASE',
            amount: 10,
            units: 1,
            stockId: text(stock, 'stockId'),
            status: 'COMPLETED',
        });
        strict_1.default.equal(denied.status, 422);
        await admin
            .patch(`/api/stocks/${text(stock, 'stockId')}`)
            .send({ availableQuantity: 5 })
            .expect(200);
        await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'INVESTMENT_PURCHASE',
            amount: 10,
            units: 1,
            stockId: text(stock, 'stockId'),
            status: 'COMPLETED',
        })
            .expect(201);
        const after = record((await admin.get(`/api/clients/${client.accountId}`).expect(200)).body, 'client');
        strict_1.default.equal(amountOf(record(after.client, 'client'), 'availableCash'), 90);
        const holdings = after.stocks;
        strict_1.default.ok(Array.isArray(holdings));
        strict_1.default.equal(amountOf(record(holdings[0], 'holding'), 'units'), 1);
    });
    (0, node_test_1.it)('will not record a bond as unsold while clients still hold it', async () => {
        const client = await openClient('Bond Holder');
        await approveKyc(client.accountId);
        await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 100,
            status: 'COMPLETED',
        })
            .expect(201);
        const bond = record((await admin
            .post('/api/bonds')
            .send({
            name: 'Gilt',
            code: 'GILT1',
            faceValue: 10,
            minimumInvestment: 10,
            couponRate: 1,
            totalAvailableUnits: 10,
            status: 'ACTIVE',
        })
            .expect(201)).body, 'bond');
        await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'BOND_PURCHASE',
            amount: 40,
            units: 4,
            bondId: text(bond, 'bondId'),
            status: 'COMPLETED',
        })
            .expect(201);
        await admin
            .patch(`/api/bonds/${text(bond, 'bondId')}`)
            .send({ remainingUnits: 10 })
            .expect(422);
    });
    (0, node_test_1.it)('refuses to move an investment onto another client', async () => {
        const owner = await openClient('Investment Owner');
        const other = await openClient('Investment Other');
        await approveKyc(owner.accountId);
        await admin
            .post('/api/transactions')
            .send({
            clientId: owner.accountId,
            type: 'DEPOSIT',
            amount: 10,
            status: 'COMPLETED',
        })
            .expect(201);
        const created = record((await admin
            .post('/api/investments')
            .send({
            clientId: owner.accountId,
            name: 'Private note',
            type: 'Note',
            amount: 10,
        })
            .expect(201)).body, 'investment');
        await admin
            .patch(`/api/investments/${text(created, 'investmentId')}`)
            .send({ clientId: other.accountId })
            .expect(422);
    });
    (0, node_test_1.it)('suspends a client and drops sessions for that client only', async () => {
        const client = await openClient('Suspended Client');
        const signedIn = supertest_1.default.agent(app.getHttpServer());
        await signedIn
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        await admin
            .patch(`/api/clients/${client.accountId}`)
            .send({ status: 'Suspended' })
            .expect(200);
        const blocked = await signedIn.get('/api/bootstrap');
        strict_1.default.equal(blocked.status, 401);
        strict_1.default.deepEqual(blocked.body, {
            statusCode: 401,
            message: 'This account is not active.',
        });
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(401);
        await admin.get('/api/bootstrap').expect(200);
        await admin
            .patch(`/api/clients/${client.accountId}`)
            .send({ status: 'Active' })
            .expect(200);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
    });
    (0, node_test_1.it)('signs out other sessions when the password changes', async () => {
        const client = await openClient('Password Client');
        const current = supertest_1.default.agent(app.getHttpServer());
        const other = supertest_1.default.agent(app.getHttpServer());
        await current
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        await other
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        await current
            .post('/api/security/password')
            .send({ password: 'Changed-42', confirm: 'Changed-42' })
            .expect(201);
        await other.get('/api/bootstrap').expect(401);
        await current.get('/api/bootstrap').expect(200);
    });
    (0, node_test_1.it)('returns one investment and keeps list rows pageable', async () => {
        const owner = await openClient('Investment Reader');
        const other = await openClient('Investment Stranger');
        await approveKyc(owner.accountId);
        await admin
            .post('/api/transactions')
            .send({
            clientId: owner.accountId,
            type: 'DEPOSIT',
            amount: 18,
            status: 'COMPLETED',
        })
            .expect(201);
        const created = record((await admin
            .post('/api/investments')
            .send({
            clientId: owner.accountId,
            name: 'Readable note',
            type: 'Note',
            amount: 18,
        })
            .expect(201)).body, 'investment');
        const id = text(created, 'investmentId');
        const fetched = record((await admin.get(`/api/investments/${id}`).expect(200)).body, 'fetched');
        strict_1.default.equal(text(fetched, 'investmentId'), id);
        strict_1.default.equal(text(fetched, 'name'), 'Readable note');
        strict_1.default.equal(amountOf(fetched, 'amount'), 18);
        strict_1.default.equal(text(fetched, 'clientId'), owner.accountId);
        const ownerAgent = supertest_1.default.agent(app.getHttpServer());
        await ownerAgent
            .post('/api/auth/login')
            .send({ email: owner.email, password: owner.signInPassword })
            .expect(201);
        const own = record((await ownerAgent.get(`/api/investments/${id}`).expect(200)).body, 'own investment');
        strict_1.default.equal(text(own, 'investmentId'), id);
        const stranger = supertest_1.default.agent(app.getHttpServer());
        await stranger
            .post('/api/auth/login')
            .send({ email: other.email, password: other.signInPassword })
            .expect(201);
        await stranger.get(`/api/investments/${id}`).expect(404);
        await admin.get('/api/investments/missing-investment').expect(404);
        const first = record((await admin.get('/api/investments?limit=1&skip=0').expect(200)).body, 'first page');
        const second = record((await admin.get('/api/investments?limit=1&skip=1').expect(200)).body, 'second page');
        const firstItems = first.items;
        const secondItems = second.items;
        strict_1.default.ok(Array.isArray(firstItems) && firstItems.length === 1);
        strict_1.default.ok(Array.isArray(secondItems) && secondItems.length === 1);
        strict_1.default.equal(first.pageSize, 1);
        strict_1.default.notEqual(text(record(firstItems[0], 'first'), 'investmentId'), text(record(secondItems[0], 'second'), 'investmentId'));
        const capped = record((await admin.get('/api/investments?limit=9000').expect(200)).body, 'capped');
        strict_1.default.equal(capped.pageSize, 500);
        const ledger = await ownerAgent
            .get('/api/transactions?limit=1&skip=0')
            .expect(200);
        strict_1.default.ok(Array.isArray(ledger.body));
    });
    (0, node_test_1.it)('stores pounds as integer pence and migrates a legacy float', async () => {
        const before = record((await admin.get('/api/account').expect(200)).body, 'account');
        const accountId = text(before, 'accountId');
        const beforeCash = amountOf(record(before.summary, 'summary'), 'availableCash');
        const deposit = record((await admin
            .post('/api/funding/deposits')
            .send({ amount: 12.34 })
            .expect(201)).body, 'deposit');
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        const raw = await connection.collection('accounts').findOne({ accountId });
        strict_1.default.equal(raw?.availableCash, (0, money_1.poundsToPence)(beforeCash) + (0, money_1.poundsToPence)(12.34));
        strict_1.default.equal(raw?.moneyUnit, 'pence');
        const after = record((await admin.get('/api/account').expect(200)).body, 'after');
        strict_1.default.equal(amountOf(record(after.summary, 'summary'), 'availableCash'), Math.round((beforeCash + 12.34) * 100) / 100);
        await admin
            .patch(`/api/transactions/${text(deposit, 'reference')}`)
            .send({ status: 'REVERSED', clientId: accountId })
            .expect(200);
        await connection.collection('accounts').insertOne({
            accountId: '90000001',
            userId: '90000001',
            email: 'legacy-money@example.com',
            passwordHash: 'not-a-secret',
            firstName: 'Legacy',
            lastName: 'Money',
            membership: 'Gold',
            accountType: 'Personal',
            baseCurrency: 'GBP · British pound',
            status: 'Active',
            role: 'CLIENT',
            availableCash: 10.55,
            passwordUpdated: false,
            nextDepositRef: 1001,
            nextWithdrawalRef: 1001,
            nextTransferRef: 1001,
        });
        await (0, migrate_money_1.convertLegacyMoneyDocuments)(connection);
        const migrated = await connection
            .collection('accounts')
            .findOne({ accountId: '90000001' });
        strict_1.default.equal(migrated?.availableCash, 1055);
        strict_1.default.equal(migrated?.moneyUnit, 'pence');
        await (0, migrate_money_1.convertLegacyMoneyDocuments)(connection);
        const again = await connection
            .collection('accounts')
            .findOne({ accountId: '90000001' });
        strict_1.default.equal(again?.availableCash, 1055);
    });
    (0, node_test_1.it)('moves available cash when an investment amount changes', async () => {
        const client = await openClient('Book Client');
        await approveKyc(client.accountId);
        await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 100,
            status: 'COMPLETED',
        })
            .expect(201);
        const created = record((await admin
            .post('/api/investments')
            .send({
            clientId: client.accountId,
            name: 'Book note',
            type: 'Note',
            amount: 40,
        })
            .expect(201)).body, 'investment');
        const investmentId = text(created, 'investmentId');
        await expectHolding(client.accountId, investmentId, 60, 40);
        await admin
            .patch(`/api/investments/${investmentId}`)
            .send({ amount: 70 })
            .expect(200);
        await expectHolding(client.accountId, investmentId, 30, 70);
        const increase = (await adjustmentRows(client.accountId)).find((row) => amountOf(row, 'amount') === -30);
        strict_1.default.ok(increase);
        await admin
            .patch(`/api/investments/${investmentId}`)
            .send({ amount: 50 })
            .expect(200);
        await expectHolding(client.accountId, investmentId, 50, 50);
        const afterDecrease = await adjustmentRows(client.accountId);
        const decrease = afterDecrease.find((row) => amountOf(row, 'amount') === 20);
        strict_1.default.ok(decrease);
        const denied = await admin
            .patch(`/api/investments/${investmentId}`)
            .send({ amount: 200 });
        strict_1.default.equal(denied.status, 422);
        strict_1.default.equal(record(denied.body, 'denied').code, 'INSUFFICIENT_CASH');
        await expectHolding(client.accountId, investmentId, 50, 50);
        strict_1.default.equal((await adjustmentRows(client.accountId)).length, afterDecrease.length);
        await admin
            .patch(`/api/transactions/${text(decrease, 'reference')}`)
            .send({ status: 'REVERSED', clientId: client.accountId })
            .expect(200);
        await expectHolding(client.accountId, investmentId, 30, 70);
        await admin
            .patch(`/api/transactions/${text(increase, 'reference')}`)
            .send({ status: 'REVERSED', clientId: client.accountId })
            .expect(200);
        await expectHolding(client.accountId, investmentId, 60, 40);
    });
    (0, node_test_1.it)('backfills a legacy transfer so reversal undoes the holding', async () => {
        const client = await openClient('Legacy Transfer');
        await approveKyc(client.accountId);
        await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 20,
            status: 'COMPLETED',
        })
            .expect(201);
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        await connection
            .collection('investments')
            .updateOne({ accountId: client.accountId, key: 'trading' }, { $set: { currentValue: 2000, invested: 2000, moneyUnit: 'pence' } });
        await connection.collection('transactions').insertOne({
            accountId: client.accountId,
            clientId: client.accountId,
            reference: `LEGACY-${client.accountId}`,
            transactionId: `LEGACY-${client.accountId}`,
            title: 'Transfer to Trading account',
            account: 'Cash · •••• 0000',
            investment: 'Trading account',
            dateLabel: '6 Oct',
            sortKey: '2026-10-06',
            status: 'Completed',
            amount: -2000,
            balanceAfter: 4000,
            method: 'Cash transfer',
            icon: 'chart',
            recent: true,
            deposit: false,
            funding: true,
            type: '',
            currency: 'GBP',
            description: '',
            notes: '',
            relatedInvestmentId: '',
            relatedBondId: '',
            relatedStockId: '',
            applied: true,
            units: 0,
            moneyUnit: 'pence',
        });
        await connection.collection('transactions').insertOne({
            accountId: client.accountId,
            clientId: client.accountId,
            reference: `AMBIG-${client.accountId}`,
            transactionId: `AMBIG-${client.accountId}`,
            title: 'Payment received',
            account: 'Cash · •••• 0000',
            investment: 'Trading account',
            dateLabel: '6 Oct',
            sortKey: '2026-10-06',
            status: 'Completed',
            amount: -500,
            balanceAfter: 4000,
            method: 'Administrator',
            icon: 'chart',
            recent: false,
            deposit: true,
            funding: false,
            type: '',
            currency: 'GBP',
            description: '',
            notes: '',
            relatedInvestmentId: '',
            relatedBondId: '',
            relatedStockId: '',
            applied: true,
            units: 0,
            moneyUnit: 'pence',
        });
        await (0, legacy_transactions_1.backfillLegacyTransactions)(connection);
        const typed = await connection
            .collection('transactions')
            .findOne({ reference: `LEGACY-${client.accountId}` });
        strict_1.default.equal(typed?.type, 'INVESTMENT_PURCHASE');
        strict_1.default.equal(typed?.relatedInvestmentId, 'trading');
        const ambiguous = await connection
            .collection('transactions')
            .findOne({ reference: `AMBIG-${client.accountId}` });
        strict_1.default.equal(ambiguous?.type, '');
        await admin
            .patch(`/api/transactions/LEGACY-${client.accountId}`)
            .send({ status: 'REVERSED', clientId: client.accountId })
            .expect(200);
        const after = record((await admin.get(`/api/clients/${client.accountId}`).expect(200)).body, 'after reversal');
        strict_1.default.equal(amountOf(record(after.client, 'client'), 'availableCash'), 40);
        const investments = after.investments;
        strict_1.default.ok(Array.isArray(investments));
        const trading = investments
            .filter(isRecord)
            .find((row) => text(row, 'key') === 'trading');
        strict_1.default.ok(trading);
        strict_1.default.equal(amountOf(trading, 'currentValue'), 0);
    });
    (0, node_test_1.it)('opens an account in one database transaction', async () => {
        const accounts = app.get((0, mongoose_1.getModelToken)(schemas_1.Account.name));
        const investments = app.get((0, mongoose_1.getModelToken)(schemas_1.Investment.name));
        const original = investments.insertMany.bind(investments);
        investments.insertMany = () => {
            throw new Error('insert failed');
        };
        const email = 'atomic-open@example.com';
        try {
            const response = await admin.post('/api/clients').send({
                name: 'Atomic Open',
                email,
                password: CLIENT_PASSWORD,
            });
            strict_1.default.notEqual(response.status, 201);
            const left = await accounts.findOne({ email }).lean();
            strict_1.default.equal(left, null);
        }
        finally {
            investments.insertMany = original;
        }
    });
    (0, node_test_1.it)('limits an address that sends too many requests', async () => {
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        await connection.collection('rate_limits').deleteMany({
            key: { $regex: '^(ip:|auth:)' },
        });
        const previous = process.env.RATE_LIMIT_GENERAL;
        process.env.RATE_LIMIT_GENERAL = '2';
        try {
            await (0, supertest_1.default)(app.getHttpServer()).get('/api/health').expect(200);
            await (0, supertest_1.default)(app.getHttpServer()).get('/api/health').expect(200);
            const limited = await (0, supertest_1.default)(app.getHttpServer()).get('/api/health');
            strict_1.default.equal(limited.status, 429);
            strict_1.default.deepEqual(limited.body, {
                statusCode: 429,
                message: 'Too many requests. Try again later.',
            });
            const headers = await (0, supertest_1.default)(app.getHttpServer())
                .get('/api/health')
                .set('Origin', 'http://localhost:4317');
            strict_1.default.equal(headers.headers['cross-origin-resource-policy'], 'cross-origin');
            strict_1.default.equal(headers.headers['access-control-allow-origin'], 'http://localhost:4317');
            strict_1.default.equal(headers.headers['access-control-allow-credentials'], 'true');
        }
        finally {
            if (previous === undefined)
                delete process.env.RATE_LIMIT_GENERAL;
            else
                process.env.RATE_LIMIT_GENERAL = previous;
            await connection.collection('rate_limits').deleteMany({
                key: { $regex: '^(ip:|auth:)' },
            });
        }
    });
    (0, node_test_1.it)('suspends another administrator but not the caller or the last active one', async () => {
        const other = await openClient('Second Admin');
        const accounts = app.get((0, mongoose_1.getModelToken)(schemas_1.Account.name));
        await accounts.updateOne({ accountId: other.accountId }, { role: 'ADMIN' });
        const signedIn = supertest_1.default.agent(app.getHttpServer());
        await signedIn
            .post('/api/auth/login')
            .send({ email: other.email, password: other.signInPassword })
            .expect(201);
        await admin
            .patch(`/api/clients/${other.accountId}`)
            .send({ status: 'Suspended' })
            .expect(200);
        const blocked = await signedIn.get('/api/bootstrap');
        strict_1.default.equal(blocked.status, 401);
        strict_1.default.equal(text(record(blocked.body, 'blocked'), 'message'), 'This account is not active.');
        const me = record((await admin.get('/api/account').expect(200)).body, 'me');
        const self = await admin
            .patch(`/api/clients/${text(me, 'accountId')}`)
            .send({ status: 'Suspended' });
        strict_1.default.equal(self.status, 422);
        strict_1.default.match(text(record(self.body, 'self'), 'message'), /own administrator/);
        await accounts.updateOne({ accountId: other.accountId }, { status: 'Suspended' });
        const service = app.get(admin_service_1.AdminService);
        await strict_1.default.rejects(() => service.setClientStatus('not-the-last-admin', text(me, 'accountId'), 'Suspended', '127.0.0.1'), (error) => {
            strict_1.default.ok(error instanceof common_1.UnprocessableEntityException);
            const body = error.getResponse();
            const message = typeof body === 'string' ? body : record(body, 'error').message;
            strict_1.default.equal(message, 'The last active administrator cannot be suspended.');
            return true;
        });
        const denied = await admin
            .post(`/api/admins/${other.accountId}/password`)
            .send({
            password: 'Changed-42',
        });
        strict_1.default.equal(denied.status, 422);
        const wrong = await admin
            .post(`/api/admins/${other.accountId}/password`)
            .send({ password: 'Changed-42', currentPassword: 'Wrong-pass1' });
        strict_1.default.equal(wrong.status, 401);
        await admin
            .post(`/api/admins/${other.accountId}/password`)
            .send({ password: 'Changed-42', currentPassword: ADMIN_PASSWORD })
            .expect(201);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: other.email, password: 'Changed-42' })
            .expect(401);
        await accounts.updateOne({ accountId: other.accountId }, { status: 'Active' });
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: other.email, password: 'Changed-42' })
            .expect(201);
        await admin
            .post(`/api/admins/${other.accountId}/password`)
            .send({ password: CLIENT_PASSWORD, currentPassword: ADMIN_PASSWORD })
            .expect(201);
        await admin
            .patch(`/api/clients/${other.accountId}`)
            .send({ status: 'Suspended' })
            .expect(200);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/reset-password')
            .send({ email: other.email })
            .expect(422);
    });
    (0, node_test_1.it)('lists other administrators and refuses a client', async () => {
        const client = await openClient('Directory Client');
        const other = await openClient('Directory Admin');
        const accounts = app.get((0, mongoose_1.getModelToken)(schemas_1.Account.name));
        await accounts.updateOne({ accountId: other.accountId }, { role: 'ADMIN' });
        const listed = await admin.get('/api/admins').expect(200);
        strict_1.default.ok(Array.isArray(listed.body));
        const rows = listed.body.filter(isRecord);
        const match = rows.find((row) => text(row, 'accountId') === other.accountId);
        strict_1.default.ok(match);
        strict_1.default.equal(text(match, 'name'), 'Directory Admin');
        strict_1.default.equal(text(match, 'email'), other.email);
        strict_1.default.equal(text(match, 'role'), 'ADMIN');
        strict_1.default.equal(text(match, 'status'), 'Active');
        strict_1.default.equal(rows.some((row) => text(row, 'accountId') === client.accountId), false);
        const serialised = JSON.stringify(listed.body);
        strict_1.default.equal(serialised.includes('passwordHash'), false);
        strict_1.default.equal(serialised.includes('citi_session'), false);
        const signedIn = supertest_1.default.agent(app.getHttpServer());
        await signedIn
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        await signedIn.get('/api/admins').expect(403);
        const stillClients = record((await admin.get(`/api/clients?q=${other.accountId}`).expect(200)).body, 'client search');
        const items = stillClients.items;
        strict_1.default.ok(Array.isArray(items));
        strict_1.default.equal(items.some((row) => isRecord(row) && text(row, 'accountId') === other.accountId), false);
    });
    async function expectHolding(accountId, investmentId, cash, amount) {
        const body = record((await admin.get(`/api/clients/${accountId}`).expect(200)).body, 'client');
        const client = record(body.client, 'client');
        strict_1.default.equal(amountOf(client, 'availableCash'), cash);
        const note = body.investments.find((row) => row.investmentId === investmentId);
        strict_1.default.ok(note);
        strict_1.default.equal(amountOf(note, 'amount'), amount);
        const invested = body.investments.reduce((sum, row) => sum + amountOf(row, 'currentValue'), 0);
        strict_1.default.equal(amountOf(record(client.summary, 'summary'), 'currentBalance'), Math.round((cash + invested) * 100) / 100);
    }
    async function adjustmentRows(accountId) {
        const listed = record((await admin
            .get(`/api/transactions?clientId=${accountId}&limit=20`)
            .expect(200)).body, 'ledger');
        const items = listed.items;
        strict_1.default.ok(Array.isArray(items));
        return items
            .filter(isRecord)
            .filter((row) => text(row, 'type') === 'ADJUSTMENT');
    }
    async function approveKyc(accountId) {
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        await connection
            .collection('accounts')
            .updateOne({ accountId }, { $set: { kycStatus: 'APPROVED' } });
    }
    async function openClient(name) {
        clientSequence += 1;
        const email = `client.${clientSequence}@example.com`;
        const start = mails.length;
        const response = await admin
            .post('/api/clients')
            .send({ name, email, password: CLIENT_PASSWORD })
            .expect(201);
        const body = record(response.body, 'opened account');
        return {
            accountId: text(body, 'accountId'),
            email: text(body, 'email'),
            role: text(body, 'role'),
            password: body.password,
            passwordHash: body.passwordHash,
            signInPassword: await readWelcomePassword(email, start),
        };
    }
    async function readWelcomePassword(email, start) {
        for (let tries = 0; tries < 50 && !mails.slice(start).some((item) => item.to === email); tries += 1) {
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
        const mail = mails
            .slice(start)
            .reverse()
            .find((item) => item.to === email);
        if (!mail)
            throw new Error(`No welcome email for ${email}`);
        const password = decodeMail(mail.body).match(/Temporary password:\s*([A-Za-z0-9]+)/)?.[1];
        if (!password)
            throw new Error('Welcome email has no temporary password');
        return password;
    }
});
function decodeMail(body) {
    return body
        .replace(/=\r?\n/g, '')
        .replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}
//# sourceMappingURL=access.integration.test.js.map