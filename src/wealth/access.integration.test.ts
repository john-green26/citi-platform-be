/* node:test awaits these hooks. The Nest HTTP server is untyped. */
/* eslint-disable @typescript-eslint/no-floating-promises, @typescript-eslint/no-unsafe-argument */
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { INestApplication, UnprocessableEntityException } from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Model } from 'mongoose';
import { SMTPServer } from 'smtp-server';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../http-security';
import { backfillLegacyTransactions } from './legacy-transactions';
import { convertLegacyMoneyDocuments } from './migrate-money';
import { poundsToPence } from './money';
import { Account, Investment } from './schemas';
import { AdminService } from './admin.service';

const ADMIN_EMAIL = 'admin@platform.com';
const ADMIN_PASSWORD = 'Harbour-42';
const CLIENT_PASSWORD = 'Harbour-42';

type Agent = ReturnType<typeof request.agent>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${label} is not an object`);
  return value;
}

function text(value: Record<string, unknown>, key: string): string {
  const field = value[key];
  if (typeof field !== 'string') throw new Error(`${key} is not a string`);
  return field;
}

function amountOf(value: Record<string, unknown>, key: string): number {
  const field = value[key];
  if (typeof field !== 'number') throw new Error(`${key} is not a number`);
  return field;
}

describe('auth and ledger access', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  let admin: Agent;
  let smtp: SMTPServer;
  let clientSequence = 0;
  const mails: { to: string; body: string }[] = [];

  before(
    async () => {
      replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
      smtp = new SMTPServer({
        authOptional: true,
        disabledCommands: ['STARTTLS', 'AUTH'],
        onData(stream, session, callback) {
          const chunks: Buffer[] = [];
          stream.on('data', (chunk: Buffer) => chunks.push(chunk));
          stream.on('end', () => {
            mails.push({
              to: session.envelope.rcptTo.map((item) => item.address).join(','),
              body: Buffer.concat(chunks).toString('utf8'),
            });
            callback();
          });
        },
      });
      await new Promise<void>((resolve) =>
        smtp.listen(0, '127.0.0.1', resolve),
      );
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

      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      app = moduleRef.createNestApplication();
      configureApp(app);
      await app.init();
      admin = request.agent(app.getHttpServer());
      await admin
        .post('/api/auth/login')
        .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
        .expect(201);
    },
    { timeout: 180_000 },
  );

  after(async () => {
    await app?.close();
    await replSet?.stop();
    await new Promise<void>((resolve) => smtp?.close(() => resolve()));
  });

  it('keeps health public and everything else signed in', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
    const bootstrap = await request(app.getHttpServer()).get('/api/bootstrap');
    assert.equal(bootstrap.status, 200);
    assert.deepEqual(bootstrap.body, { signedIn: false, recognized: false });
    await request(app.getHttpServer()).get('/api/account').expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'new@example.com', password: CLIENT_PASSWORD })
      .expect(403);
  });

  it('does not return secrets from sign-in or account creation', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.deepEqual(login.body, { signedIn: true, role: 'ADMIN' });
    const serialised = JSON.stringify(login.body);
    assert.equal(serialised.includes('passwordHash'), false);
    assert.equal(serialised.includes('Harbour'), false);

    const created = await openClient('Secret Check');
    assert.equal(created.password, undefined);
    assert.equal(created.passwordHash, undefined);
    assert.equal(created.role, 'CLIENT');
  });

  it('locks sign-in after repeated failures', async () => {
    const email = 'missing-person@example.com';
    for (let attempt = 0; attempt < 7; attempt += 1) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password: 'Wrong-pass1' })
        .expect(401);
    }
    const locked = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Wrong-pass1' });
    assert.equal(locked.status, 429);
    assert.deepEqual(locked.body, {
      statusCode: 429,
      message: 'Too many sign-in attempts. Try again later.',
    });
  });

  it('reverses an administrator cash movement on that administrator', async () => {
    const account = record(
      (await admin.get('/api/account').expect(200)).body,
      'account',
    );
    const deposit = record(
      (
        await admin
          .post('/api/funding/deposits')
          .send({ amount: 50 })
          .expect(201)
      ).body,
      'deposit',
    );
    const reversed = await admin
      .patch(`/api/transactions/${text(deposit, 'reference')}`)
      .send({ status: 'REVERSED', clientId: text(account, 'accountId') });
    assert.equal(reversed.status, 200);
    const reversedBody = record(reversed.body, 'reversal');
    assert.equal(text(reversedBody, 'status'), 'REVERSED');
    const after = record(
      (await admin.get('/api/account').expect(200)).body,
      'account',
    );
    const summary = record(after.summary, 'summary');
    assert.equal(amountOf(summary, 'availableCash'), 0);
  });

  it('stops a client from using administrator routes or another client ledger', async () => {
    const ada = await openClient('Ada Lovelace');
    const grace = await openClient('Grace Hopper');
    const adaAgent = request.agent(app.getHttpServer());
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
    assert.equal(profile.status, 422);
    const renamed = record(
      (
        await adaAgent
          .patch('/api/account')
          .send({ role: 'ADMIN', firstName: 'Ada' })
          .expect(200)
      ).body,
      'profile',
    );
    const renamedAccount = record(renamed.account, 'account');
    assert.equal(text(renamedAccount, 'role'), 'CLIENT');
    assert.equal(text(renamedAccount, 'firstName'), 'Ada');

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
    const adjustment = record(
      (
        await admin
          .post('/api/transactions')
          .send({
            clientId: grace.accountId,
            type: 'ADJUSTMENT',
            amount: 5,
            direction: 'credit',
            status: 'COMPLETED',
          })
          .expect(201)
      ).body,
      'adjustment',
    );

    await adaAgent
      .get(`/api/transactions/${text(adjustment, 'reference')}`)
      .expect(404);
    const own = await adaAgent.get('/api/transactions').expect(200);
    assert.ok(Array.isArray(own.body));
    const amounts = own.body
      .filter(isRecord)
      .map((row) => amountOf(row, 'amount'));
    assert.equal(amounts.includes(40), false);
    assert.equal(amounts.includes(25), true);

    const ambiguous = await admin
      .patch('/api/transactions/DEP-1001')
      .send({ status: 'REVERSED' });
    assert.equal(ambiguous.status, 409);

    const reversed = record(
      (
        await admin
          .patch('/api/transactions/DEP-1001')
          .send({ status: 'REVERSED', clientId: ada.accountId })
          .expect(200)
      ).body,
      'reversal',
    );
    assert.equal(text(reversed, 'clientId'), ada.accountId);
    assert.equal(text(reversed, 'status'), 'REVERSED');

    const adaRecord = record(
      (await admin.get(`/api/clients/${ada.accountId}`).expect(200)).body,
      'ada',
    );
    const graceRecord = record(
      (await admin.get(`/api/clients/${grace.accountId}`).expect(200)).body,
      'grace',
    );
    assert.equal(
      amountOf(record(adaRecord.client, 'ada client'), 'availableCash'),
      0,
    );
    assert.equal(
      amountOf(record(graceRecord.client, 'grace client'), 'availableCash'),
      45,
    );
  });

  it('rejects a stock purchase that the inventory cannot cover', async () => {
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
    const stock = record(
      (
        await admin
          .post('/api/stocks')
          .send({
            symbol: 'ACME',
            companyName: 'Acme',
            currentPrice: 10,
            availableQuantity: 0,
          })
          .expect(201)
      ).body,
      'stock',
    );
    const denied = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'INVESTMENT_PURCHASE',
      amount: 10,
      units: 1,
      stockId: text(stock, 'stockId'),
      status: 'COMPLETED',
    });
    assert.equal(denied.status, 422);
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
    const after = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'client',
    );
    assert.equal(amountOf(record(after.client, 'client'), 'availableCash'), 90);
    const holdings = after.stocks;
    assert.ok(Array.isArray(holdings));
    assert.equal(amountOf(record(holdings[0], 'holding'), 'units'), 1);
  });

  it('will not record a bond as unsold while clients still hold it', async () => {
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
    const bond = record(
      (
        await admin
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
          .expect(201)
      ).body,
      'bond',
    );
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

  it('refuses to move an investment onto another client', async () => {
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
    const created = record(
      (
        await admin
          .post('/api/investments')
          .send({
            clientId: owner.accountId,
            name: 'Private note',
            type: 'Note',
            amount: 10,
          })
          .expect(201)
      ).body,
      'investment',
    );
    await admin
      .patch(`/api/investments/${text(created, 'investmentId')}`)
      .send({ clientId: other.accountId })
      .expect(422);
  });

  it('suspends a client and drops sessions for that client only', async () => {
    const client = await openClient('Suspended Client');
    const signedIn = request.agent(app.getHttpServer());
    await signedIn
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    await admin
      .patch(`/api/clients/${client.accountId}`)
      .send({ status: 'Suspended' })
      .expect(200);
    const blocked = await signedIn.get('/api/bootstrap');
    assert.equal(blocked.status, 401);
    assert.deepEqual(blocked.body, {
      statusCode: 401,
      message: 'This account is not active.',
    });
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(401);
    await admin.get('/api/bootstrap').expect(200);
    await admin
      .patch(`/api/clients/${client.accountId}`)
      .send({ status: 'Active' })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
  });

  it('signs out other sessions when the password changes', async () => {
    const client = await openClient('Password Client');
    const current = request.agent(app.getHttpServer());
    const other = request.agent(app.getHttpServer());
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
    const signedOut = await other.get('/api/bootstrap');
    assert.equal(signedOut.status, 200);
    assert.equal(record(signedOut.body, 'signed out').signedIn, false);
    await other.get('/api/account').expect(401);
    await current.get('/api/bootstrap').expect(200);
  });

  it('returns one investment and keeps list rows pageable', async () => {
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
    const created = record(
      (
        await admin
          .post('/api/investments')
          .send({
            clientId: owner.accountId,
            name: 'Readable note',
            type: 'Note',
            amount: 18,
          })
          .expect(201)
      ).body,
      'investment',
    );
    const id = text(created, 'investmentId');
    const fetched = record(
      (await admin.get(`/api/investments/${id}`).expect(200)).body,
      'fetched',
    );
    assert.equal(text(fetched, 'investmentId'), id);
    assert.equal(text(fetched, 'name'), 'Readable note');
    assert.equal(amountOf(fetched, 'amount'), 18);
    assert.equal(text(fetched, 'clientId'), owner.accountId);

    const ownerAgent = request.agent(app.getHttpServer());
    await ownerAgent
      .post('/api/auth/login')
      .send({ email: owner.email, password: owner.signInPassword })
      .expect(201);
    const own = record(
      (await ownerAgent.get(`/api/investments/${id}`).expect(200)).body,
      'own investment',
    );
    assert.equal(text(own, 'investmentId'), id);

    const stranger = request.agent(app.getHttpServer());
    await stranger
      .post('/api/auth/login')
      .send({ email: other.email, password: other.signInPassword })
      .expect(201);
    await stranger.get(`/api/investments/${id}`).expect(404);
    await admin.get('/api/investments/missing-investment').expect(404);

    const first = record(
      (await admin.get('/api/investments?limit=1&skip=0').expect(200)).body,
      'first page',
    );
    const second = record(
      (await admin.get('/api/investments?limit=1&skip=1').expect(200)).body,
      'second page',
    );
    const firstItems = first.items;
    const secondItems = second.items;
    assert.ok(Array.isArray(firstItems) && firstItems.length === 1);
    assert.ok(Array.isArray(secondItems) && secondItems.length === 1);
    assert.equal(first.pageSize, 1);
    assert.notEqual(
      text(record(firstItems[0], 'first'), 'investmentId'),
      text(record(secondItems[0], 'second'), 'investmentId'),
    );
    const capped = record(
      (await admin.get('/api/investments?limit=9000').expect(200)).body,
      'capped',
    );
    assert.equal(capped.pageSize, 500);

    const ledger = await ownerAgent
      .get('/api/transactions?limit=1&skip=0')
      .expect(200);
    assert.ok(Array.isArray(ledger.body));
  });

  it('stores pounds as integer pence and migrates a legacy float', async () => {
    const before = record(
      (await admin.get('/api/account').expect(200)).body,
      'account',
    );
    const accountId = text(before, 'accountId');
    const beforeCash = amountOf(
      record(before.summary, 'summary'),
      'availableCash',
    );
    const deposit = record(
      (
        await admin
          .post('/api/funding/deposits')
          .send({ amount: 12.34 })
          .expect(201)
      ).body,
      'deposit',
    );
    const connection = app.get<Connection>(getConnectionToken());
    const raw = await connection.collection('accounts').findOne({ accountId });
    assert.equal(
      raw?.availableCash,
      poundsToPence(beforeCash) + poundsToPence(12.34),
    );
    assert.equal(raw?.moneyUnit, 'pence');
    const after = record(
      (await admin.get('/api/account').expect(200)).body,
      'after',
    );
    assert.equal(
      amountOf(record(after.summary, 'summary'), 'availableCash'),
      Math.round((beforeCash + 12.34) * 100) / 100,
    );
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
    await convertLegacyMoneyDocuments(connection);
    const migrated = await connection
      .collection('accounts')
      .findOne({ accountId: '90000001' });
    assert.equal(migrated?.availableCash, 1055);
    assert.equal(migrated?.moneyUnit, 'pence');
    await convertLegacyMoneyDocuments(connection);
    const again = await connection
      .collection('accounts')
      .findOne({ accountId: '90000001' });
    assert.equal(again?.availableCash, 1055);
  });

  it('moves available cash when an investment amount changes', async () => {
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
    const created = record(
      (
        await admin
          .post('/api/investments')
          .send({
            clientId: client.accountId,
            name: 'Book note',
            type: 'Note',
            amount: 40,
          })
          .expect(201)
      ).body,
      'investment',
    );
    const investmentId = text(created, 'investmentId');
    await expectHolding(client.accountId, investmentId, 60, 40);

    await admin
      .patch(`/api/investments/${investmentId}`)
      .send({ amount: 70 })
      .expect(200);
    await expectHolding(client.accountId, investmentId, 30, 70);
    const increase = (await adjustmentRows(client.accountId)).find(
      (row) => amountOf(row, 'amount') === -30,
    );
    assert.ok(increase);

    await admin
      .patch(`/api/investments/${investmentId}`)
      .send({ amount: 50 })
      .expect(200);
    await expectHolding(client.accountId, investmentId, 50, 50);
    const afterDecrease = await adjustmentRows(client.accountId);
    const decrease = afterDecrease.find(
      (row) => amountOf(row, 'amount') === 20,
    );
    assert.ok(decrease);

    const denied = await admin
      .patch(`/api/investments/${investmentId}`)
      .send({ amount: 200 });
    assert.equal(denied.status, 422);
    assert.equal(record(denied.body, 'denied').code, 'INSUFFICIENT_CASH');
    await expectHolding(client.accountId, investmentId, 50, 50);
    assert.equal(
      (await adjustmentRows(client.accountId)).length,
      afterDecrease.length,
    );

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

  it('backfills a legacy transfer so reversal undoes the holding', async () => {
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
    const connection = app.get<Connection>(getConnectionToken());
    await connection
      .collection('investments')
      .updateOne(
        { accountId: client.accountId, key: 'trading' },
        { $set: { currentValue: 2000, invested: 2000, moneyUnit: 'pence' } },
      );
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
    await backfillLegacyTransactions(connection);
    const typed = await connection
      .collection('transactions')
      .findOne({ reference: `LEGACY-${client.accountId}` });
    assert.equal(typed?.type, 'INVESTMENT_PURCHASE');
    assert.equal(typed?.relatedInvestmentId, 'trading');
    const ambiguous = await connection
      .collection('transactions')
      .findOne({ reference: `AMBIG-${client.accountId}` });
    assert.equal(ambiguous?.type, '');

    await admin
      .patch(`/api/transactions/LEGACY-${client.accountId}`)
      .send({ status: 'REVERSED', clientId: client.accountId })
      .expect(200);
    const after = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'after reversal',
    );
    assert.equal(amountOf(record(after.client, 'client'), 'availableCash'), 40);
    const investments = after.investments;
    assert.ok(Array.isArray(investments));
    const trading = investments
      .filter(isRecord)
      .find((row) => text(row, 'key') === 'trading');
    assert.ok(trading);
    assert.equal(amountOf(trading, 'currentValue'), 0);
  });

  it('opens an account in one database transaction', async () => {
    const accounts = app.get<Model<Account>>(getModelToken(Account.name));
    const investments = app.get<Model<Investment>>(
      getModelToken(Investment.name),
    );
    const original = investments.insertMany.bind(investments);
    investments.insertMany = () => {
      throw new Error('insert failed');
    };
    const email = 'atomic-open@example.com';
    try {
      const response = await admin.post('/api/clients').send({
        name: 'Atomic Open',
        email,
        temporaryPassword: CLIENT_PASSWORD,
      });
      assert.notEqual(response.status, 201);
      const left = await accounts.findOne({ email }).lean();
      assert.equal(left, null);
    } finally {
      investments.insertMany = original;
    }
  });

  it('limits an address that sends too many requests', async () => {
    const connection = app.get<Connection>(getConnectionToken());
    await connection.collection('rate_limits').deleteMany({
      key: { $regex: '^(ip:|auth:)' },
    });
    const previous = process.env.RATE_LIMIT_GENERAL;
    process.env.RATE_LIMIT_GENERAL = '2';
    try {
      await request(app.getHttpServer()).get('/api/health').expect(200);
      await request(app.getHttpServer()).get('/api/health').expect(200);
      const limited = await request(app.getHttpServer()).get('/api/health');
      assert.equal(limited.status, 429);
      assert.deepEqual(limited.body, {
        statusCode: 429,
        message: 'Too many requests. Try again later.',
      });
      const headers = await request(app.getHttpServer())
        .get('/api/health')
        .set('Origin', 'http://localhost:4317');
      assert.equal(
        headers.headers['cross-origin-resource-policy'],
        'cross-origin',
      );
      assert.equal(
        headers.headers['access-control-allow-origin'],
        'http://localhost:4317',
      );
      assert.equal(headers.headers['access-control-allow-credentials'], 'true');
    } finally {
      if (previous === undefined) delete process.env.RATE_LIMIT_GENERAL;
      else process.env.RATE_LIMIT_GENERAL = previous;
      await connection.collection('rate_limits').deleteMany({
        key: { $regex: '^(ip:|auth:)' },
      });
    }
  });

  it('suspends another administrator but not the caller or the last active one', async () => {
    const other = await openClient('Second Admin');
    const accounts = app.get<Model<Account>>(getModelToken(Account.name));
    await accounts.updateOne({ accountId: other.accountId }, { role: 'ADMIN' });
    const signedIn = request.agent(app.getHttpServer());
    await signedIn
      .post('/api/auth/login')
      .send({ email: other.email, password: other.signInPassword })
      .expect(201);
    await admin
      .patch(`/api/clients/${other.accountId}`)
      .send({ status: 'Suspended' })
      .expect(200);
    const blocked = await signedIn.get('/api/bootstrap');
    assert.equal(blocked.status, 401);
    assert.equal(
      text(record(blocked.body, 'blocked'), 'message'),
      'This account is not active.',
    );

    const me = record((await admin.get('/api/account').expect(200)).body, 'me');
    const self = await admin
      .patch(`/api/clients/${text(me, 'accountId')}`)
      .send({ status: 'Suspended' });
    assert.equal(self.status, 422);
    assert.match(
      text(record(self.body, 'self'), 'message'),
      /own administrator/,
    );

    await accounts.updateOne(
      { accountId: other.accountId },
      { status: 'Suspended' },
    );
    const service = app.get(AdminService);
    await assert.rejects(
      () =>
        service.setClientStatus(
          'not-the-last-admin',
          text(me, 'accountId'),
          'Suspended',
          '127.0.0.1',
        ),
      (error: unknown) => {
        assert.ok(error instanceof UnprocessableEntityException);
        const body = error.getResponse();
        const message =
          typeof body === 'string' ? body : record(body, 'error').message;
        assert.equal(
          message,
          'The last active administrator cannot be suspended.',
        );
        return true;
      },
    );

    const denied = await admin
      .post(`/api/admins/${other.accountId}/password`)
      .send({
        password: 'Changed-42',
      });
    assert.equal(denied.status, 422);
    const wrong = await admin
      .post(`/api/admins/${other.accountId}/password`)
      .send({ password: 'Changed-42', currentPassword: 'Wrong-pass1' });
    assert.equal(wrong.status, 401);
    await admin
      .post(`/api/admins/${other.accountId}/password`)
      .send({ password: 'Changed-42', currentPassword: ADMIN_PASSWORD })
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: other.email, password: 'Changed-42' })
      .expect(401);
    await accounts.updateOne(
      { accountId: other.accountId },
      { status: 'Active' },
    );
    await request(app.getHttpServer())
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
    // Reset needs an emailed token; an email alone cannot change a password.
    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ email: other.email })
      .expect(422);
  });

  it('lists other administrators and refuses a client', async () => {
    const client = await openClient('Directory Client');
    const other = await openClient('Directory Admin');
    const accounts = app.get<Model<Account>>(getModelToken(Account.name));
    await accounts.updateOne({ accountId: other.accountId }, { role: 'ADMIN' });

    const listed = await admin.get('/api/admins').expect(200);
    assert.ok(Array.isArray(listed.body));
    const rows = listed.body.filter(isRecord);
    const match = rows.find(
      (row) => text(row, 'accountId') === other.accountId,
    );
    assert.ok(match);
    assert.equal(text(match, 'name'), 'Directory Admin');
    assert.equal(text(match, 'email'), other.email);
    assert.equal(text(match, 'role'), 'ADMIN');
    assert.equal(text(match, 'status'), 'Active');
    assert.equal(
      rows.some((row) => text(row, 'accountId') === client.accountId),
      false,
    );
    const serialised = JSON.stringify(listed.body);
    assert.equal(serialised.includes('passwordHash'), false);
    assert.equal(serialised.includes('citi_session'), false);

    const signedIn = request.agent(app.getHttpServer());
    await signedIn
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    await signedIn.get('/api/admins').expect(403);

    const stillClients = record(
      (await admin.get(`/api/clients?q=${other.accountId}`).expect(200)).body,
      'client search',
    );
    const items = stillClients.items;
    assert.ok(Array.isArray(items));
    assert.equal(
      items.some(
        (row) => isRecord(row) && text(row, 'accountId') === other.accountId,
      ),
      false,
    );
  });

  async function expectHolding(
    accountId: string,
    investmentId: string,
    cash: number,
    amount: number,
  ) {
    const body = record(
      (await admin.get(`/api/clients/${accountId}`).expect(200)).body,
      'client',
    );
    const client = record(body.client, 'client');
    assert.equal(amountOf(client, 'availableCash'), cash);
    const note = (body.investments as Record<string, unknown>[]).find(
      (row) => row.investmentId === investmentId,
    );
    assert.ok(note);
    assert.equal(amountOf(note, 'amount'), amount);
    const invested = (body.investments as Record<string, unknown>[]).reduce(
      (sum, row) => sum + amountOf(row, 'currentValue'),
      0,
    );
    assert.equal(
      amountOf(record(client.summary, 'summary'), 'currentBalance'),
      Math.round((cash + invested) * 100) / 100,
    );
  }

  async function adjustmentRows(accountId: string) {
    const listed = record(
      (
        await admin
          .get(`/api/transactions?clientId=${accountId}&limit=20`)
          .expect(200)
      ).body,
      'ledger',
    );
    const items = listed.items;
    assert.ok(Array.isArray(items));
    return items
      .filter(isRecord)
      .filter((row) => text(row, 'type') === 'ADJUSTMENT');
  }

  async function approveKyc(accountId: string) {
    const connection = app.get<Connection>(getConnectionToken());
    await connection
      .collection('accounts')
      .updateOne({ accountId }, { $set: { kycStatus: 'APPROVED' } });
  }

  async function openClient(name: string) {
    clientSequence += 1;
    const email = `client.${clientSequence}@example.com`;
    const response = await admin
      .post('/api/clients')
      .send({ name, email, temporaryPassword: CLIENT_PASSWORD })
      .expect(201);
    const body = record(response.body, 'opened account');
    return {
      accountId: text(body, 'accountId'),
      email: text(body, 'email'),
      role: text(body, 'role'),
      password: body.password,
      passwordHash: body.passwordHash,
      signInPassword: CLIENT_PASSWORD,
    };
  }
});
