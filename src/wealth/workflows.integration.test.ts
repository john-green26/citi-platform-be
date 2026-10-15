/* node:test awaits these hooks. The Nest HTTP server is untyped. */
/* eslint-disable @typescript-eslint/no-floating-promises, @typescript-eslint/no-unsafe-argument */
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { AdminService } from './admin.service';
import { poundsToPence } from './money';
import { Test } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import { SMTPServer } from 'smtp-server';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../http-security';
import { totp, totpStep } from '../auth/totp';
import { inspectPdf } from './pdf';

const ADMIN_EMAIL = 'admin@platform.com';
const ADMIN_PASSWORD = 'Harbour-42';
const CLIENT_PASSWORD = 'Harbour-42';
const TEST_DATABASE = 'citi-wealth-test';

type Agent = ReturnType<typeof request.agent>;
type Mail = { to: string; body: string };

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

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A small PNG so the upload is accepted by its bytes. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj << >> endobj\n%%EOF\n');

describe('account workflows', () => {
  let replSet: MongoMemoryReplSet;
  let app: INestApplication;
  let admin: Agent;
  let smtp: SMTPServer;
  let kycDir: string;
  const mails: Mail[] = [];
  let clientSequence = 0;

  before(
    async () => {
      replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
      kycDir = mkdtempSync(join(tmpdir(), 'kyc-test-'));
      smtp = new SMTPServer({
        authOptional: true,
        disabledCommands: ['STARTTLS', 'AUTH'],
        onData(stream, session, callback) {
          const chunks: Buffer[] = [];
          stream.on('data', (chunk: Buffer) => chunks.push(chunk));
          stream.on('end', () => {
            mails.push({
              to: session.envelope.rcptTo.map((r) => r.address).join(','),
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

      process.env.MONGODB_URI = replSet.getUri(TEST_DATABASE);
      process.env.ADMIN_EMAIL = ADMIN_EMAIL;
      process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
      process.env.NODE_ENV = 'test';
      process.env.MAIL_HOST = '127.0.0.1';
      process.env.MAIL_PORT = String(port);
      process.env.MAIL_SECURE = 'false';
      process.env.MAIL_FROM = 'desk@example.test';
      process.env.APP_URL = 'https://portal.example.test';
      delete process.env.SESSION_COOKIE_SECURE;
      delete process.env.SESSION_EXPIRY_DAYS;
      process.env.KYC_STORAGE_DIR = kycDir;
      process.env.KYC_MAX_FILE_MB = '1';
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
    if (kycDir) rmSync(kycDir, { recursive: true, force: true });
  });

  it('uses a separate test database', () => {
    const connection = app.get<Connection>(getConnectionToken());
    assert.equal(connection.db?.databaseName, TEST_DATABASE);
  });

  it('resets a password through an emailed single-use link that expires', async () => {
    const client = await openClient('Reset Person');
    const baseline = mails.length;
    const unknown = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.test' });
    assert.equal(unknown.status, 201);
    assert.equal(record(unknown.body, 'unknown').sent, true);
    assert.equal(mails.length, baseline);

    const asked = await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: client.email });
    assert.equal(asked.status, 201);
    assert.deepEqual(asked.body, { sent: true, expiresInMinutes: 30 });
    for (let tries = 0; tries < 50 && mails.length === baseline; tries += 1) {
      await wait(100);
    }
    assert.equal(mails.length, baseline + 1);
    assert.equal(mails[baseline].to, client.email);
    const match = decodeMail(mails[baseline].body).match(
      /https:\/\/portal\.example\.test\/reset-password\?token=([0-9a-f]+)/,
    );
    assert.ok(match, 'reset link is in the email');
    const token = match[1];
    assert.equal(token.length, 64);

    const checked = await request(app.getHttpServer()).get(
      `/api/auth/reset-password/${token}`,
    );
    assert.equal(checked.status, 200);
    const checkedBody = record(checked.body, 'checked');
    assert.equal(checkedBody.valid, true);
    assert.equal(checkedBody.mfaRequired, false);
    assert.equal(String(checkedBody.email).includes(client.email), false);
    await request(app.getHttpServer())
      .get('/api/auth/reset-password/not-a-token')
      .expect(400);

    const weak = await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token, password: 'short', confirm: 'short' });
    assert.equal(weak.status, 400);
    const mismatch = await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token, password: 'Changed-42', confirm: 'Changed-43' });
    assert.equal(mismatch.status, 400);

    const signedIn = request.agent(app.getHttpServer());
    await signedIn
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    const done = await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token, password: 'Changed-42', confirm: 'Changed-42' });
    assert.equal(done.status, 201);
    assert.deepEqual(done.body, { status: 'Updated' });
    const ended = await signedIn.get('/api/bootstrap');
    assert.equal(ended.status, 200);
    assert.equal(record(ended.body, 'ended').signedIn, false);
    await signedIn.get('/api/account').expect(401);

    const reused = await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token, password: 'Changed-99', confirm: 'Changed-99' });
    assert.equal(reused.status, 410);
    await request(app.getHttpServer())
      .get(`/api/auth/reset-password/${token}`)
      .expect(410);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: 'Changed-42' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/auth/forgot-password')
      .send({ email: client.email })
      .expect(201);
    for (let tries = 0; tries < 50 && mails.length < baseline + 2; tries += 1) {
      await wait(100);
    }
    const second = decodeMail(mails[baseline + 1].body).match(
      /token=([0-9a-f]{64})/,
    )?.[1];
    assert.ok(second);
    const connection = app.get<Connection>(getConnectionToken());
    const stored = await connection
      .collection('password_resets')
      .find({ accountId: client.accountId })
      .toArray();
    assert.equal(
      stored.some((row) => row.tokenHash === second),
      false,
      'raw token is not stored',
    );
    await connection
      .collection('password_resets')
      .updateMany(
        { accountId: client.accountId },
        { $set: { expiresAt: new Date(Date.now() - 1000) } },
      );
    const expired = await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token: second, password: 'Changed-77', confirm: 'Changed-77' });
    assert.equal(expired.status, 410);
    assert.match(text(record(expired.body, 'expired'), 'message'), /expired/);
  });

  it('refuses to pretend a reset email was sent when mail is not configured', async () => {
    const host = process.env.MAIL_HOST;
    delete process.env.MAIL_HOST;
    try {
      const refused = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email: ADMIN_EMAIL });
      assert.equal(refused.status, 503);
      assert.match(
        text(record(refused.body, 'refusal'), 'message'),
        /No reset link was sent/,
      );
    } finally {
      process.env.MAIL_HOST = host;
    }
    const before = mails.length;
    process.env.MAIL_PORT = '1';
    try {
      const failed = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email: ADMIN_EMAIL });
      assert.equal(failed.status, 502);
    } finally {
      const address = smtp.server.address();
      process.env.MAIL_PORT = String(
        typeof address === 'object' && address ? address.port : 0,
      );
    }
    assert.equal(mails.length, before);
    const connection = app.get<Connection>(getConnectionToken());
    const adminAccount = await connection
      .collection('accounts')
      .findOne({ email: ADMIN_EMAIL });
    const leftover = await connection
      .collection('password_resets')
      .countDocuments({ accountId: adminAccount?.accountId, usedAt: null });
    assert.equal(leftover, 0, 'a failed send leaves no live token');
  });

  it('enrols an authenticator and asks for its code at sign-in', async () => {
    const client = await openClient('Mfa Person');
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    const status = record(
      (await agent.get('/api/auth/mfa').expect(200)).body,
      'status',
    );
    assert.equal(status.enrolled, false);
    assert.equal(status.available, true);

    await agent
      .post('/api/auth/mfa/verify')
      .send({ code: '123456' })
      .expect(400);

    const enrol = record(
      (await agent.post('/api/auth/mfa/enroll').expect(201)).body,
      'enrol',
    );
    const secret = text(enrol, 'secret');
    assert.match(text(enrol, 'otpauth'), /^otpauth:\/\/totp\//);
    assert.equal(enrol.enrolled, false);

    // A pending (unconfirmed) secret must not be accepted at sign-in.
    const plain = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword });
    assert.equal(plain.status, 201);
    assert.equal(record(plain.body, 'plain').signedIn, true);

    const wrong = await agent
      .post('/api/auth/mfa/verify')
      .send({ code: totp(secret, totpStep() + 5) });
    assert.equal(wrong.status, 401);
    const shape = await agent.post('/api/auth/mfa/verify').send({ code: '12' });
    assert.equal(shape.status, 422);
    const enrolledCode = totp(secret);
    const confirmed = record(
      (
        await agent
          .post('/api/auth/mfa/verify')
          .send({ code: enrolledCode })
          .expect(201)
      ).body,
      'confirmed',
    );
    assert.equal(confirmed.enrolled, true);
    const after = record(
      (await agent.get('/api/auth/mfa').expect(200)).body,
      'after',
    );
    assert.equal(after.enrolled, true);
    const bootstrap = record(
      (await agent.get('/api/bootstrap').expect(200)).body,
      'bootstrap',
    );
    assert.equal(
      record(record(bootstrap.session, 's').mfa, 'mfa').enrolled,
      true,
    );

    const challenged = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword });
    assert.equal(challenged.status, 201);
    assert.equal(record(challenged.body, 'challenged').signedIn, false);
    assert.equal(record(challenged.body, 'challenged').mfaRequired, true);
    const challenge = text(record(challenged.body, 'challenge'), 'challenge');
    assert.equal(
      challenged.headers['set-cookie'],
      undefined,
      'no session cookie before the code',
    );

    const second = request.agent(app.getHttpServer());
    const refused = await second
      .post('/api/auth/login/mfa')
      .send({ challenge, code: totp(secret, totpStep() + 7) });
    assert.equal(refused.status, 401);
    const lockedOut = await second.get('/api/bootstrap');
    assert.equal(lockedOut.status, 200);
    assert.equal(record(lockedOut.body, 'locked out').signedIn, false);
    await second.get('/api/account').expect(401);

    // The step that confirmed enrolment is spent: the same code is refused.
    const spent = await second
      .post('/api/auth/login/mfa')
      .send({ challenge, code: enrolledCode });
    assert.equal(spent.status, 401);
    assert.equal(
      text(record(spent.body, 'spent'), 'message'),
      'That code is not correct.',
    );

    // Rewind the stored step (as if 30 seconds passed) instead of sleeping.
    await rewindStep(client.accountId);
    const code = totp(secret);
    const signed = await second
      .post('/api/auth/login/mfa')
      .send({ challenge, code });
    assert.equal(signed.status, 201);
    assert.deepEqual(signed.body, { signedIn: true, role: 'CLIENT' });
    await second.get('/api/bootstrap').expect(200);

    // Challenge is single-use and the same code cannot be replayed.
    const replay = await request(app.getHttpServer())
      .post('/api/auth/login/mfa')
      .send({ challenge, code });
    assert.equal(replay.status, 401);
    const again = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword });
    const replayed = await request(app.getHttpServer())
      .post('/api/auth/login/mfa')
      .send({
        challenge: text(record(again.body, 'again'), 'challenge'),
        code,
      });
    assert.equal(replayed.status, 401);
    const expiredChallenge = await request(app.getHttpServer())
      .post('/api/auth/login/mfa')
      .send({ challenge: 'f'.repeat(64), code });
    assert.equal(expiredChallenge.status, 401);

    // Not enrolled: a stranger cannot be asked for a code they never set up.
    const other = await openClient('No Mfa Person');
    const otherAgent = request.agent(app.getHttpServer());
    await otherAgent
      .post('/api/auth/login')
      .send({ email: other.email, password: other.signInPassword })
      .expect(201);
    await otherAgent
      .post('/api/auth/mfa/disable')
      .send({ password: other.signInPassword, code: '123456' })
      .expect(400);

    // Turning it off needs the password and a current code.
    const badPassword = await second
      .post('/api/auth/mfa/disable')
      .send({ password: 'Wrong-pass1', code: totp(secret) });
    assert.equal(badPassword.status, 401);
    await rewindStep(client.accountId);
    const off = await second
      .post('/api/auth/mfa/disable')
      .send({ password: client.signInPassword, code: totp(secret) });
    assert.equal(off.status, 201);
    assert.equal(record(off.body, 'off').enrolled, false);
    const back = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword });
    assert.equal(record(back.body, 'back').signedIn, true);

    // An administrator can reset a client's authenticator; a client cannot.
    await second.post('/api/auth/mfa/enroll').expect(201);
    await second.post(`/api/clients/${client.accountId}/mfa/reset`).expect(403);
    const reset = await admin.post(
      `/api/clients/${client.accountId}/mfa/reset`,
    );
    assert.equal(reset.status, 201);
    await admin.post('/api/clients/missing/mfa/reset').expect(404);
  });

  it('stores KYC files and keeps an approval or rejection across requests', async () => {
    const client = await openClient('Kyc Person');
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);

    const empty = record((await agent.get('/api/kyc').expect(200)).body, 'kyc');
    assert.equal(empty.status, 'NOT_SUBMITTED');
    assert.equal(empty.documentCount, 0);

    const noFile = await agent
      .post('/api/kyc/documents')
      .field('kind', 'PASSPORT');
    assert.equal(noFile.status, 422);
    const badKind = await agent
      .post('/api/kyc/documents')
      .field('kind', 'SELFIE')
      .attach('file', PNG, 'passport.png');
    assert.equal(badKind.status, 422);
    const badType = await agent
      .post('/api/kyc/documents')
      .field('kind', 'PASSPORT')
      .attach('file', Buffer.from('MZ not really a pdf'), 'passport.pdf');
    assert.equal(badType.status, 422);
    assert.match(
      text(record(badType.body, 'type'), 'message'),
      /PDF, JPEG, or PNG/,
    );
    const tooBig = await agent
      .post('/api/kyc/documents')
      .field('kind', 'PASSPORT')
      .attach(
        'file',
        Buffer.concat([PNG, Buffer.alloc(1024 * 1024 + 10)]),
        'big.png',
      );
    assert.ok([413, 422].includes(tooBig.status), `status ${tooBig.status}`);
    assert.equal(readdirSync(kycDir).length, 0, 'refused files are not stored');

    const uploaded = record(
      (
        await agent
          .post('/api/kyc/documents')
          .field('kind', 'PASSPORT')
          .attach('file', PNG, '../evil/passport.png')
          .expect(201)
      ).body,
      'upload',
    );
    assert.equal(uploaded.status, 'Submitted');
    const doc = record(uploaded.document, 'document');
    assert.equal(text(doc, 'mimeType'), 'image/png');
    assert.equal(text(doc, 'fileName'), 'passport.png');
    assert.equal(text(doc, 'status'), 'PENDING');
    await agent
      .post('/api/kyc/documents')
      .field('kind', 'PROOF_OF_ADDRESS')
      .attach('file', PDF_BYTES, 'bill.pdf')
      .expect(201);
    const files = readdirSync(kycDir);
    assert.equal(files.length, 2);
    assert.ok(
      files.every((name) => /^kyc-[0-9a-f]{16}\.(png|pdf)$/.test(name)),
    );
    assert.deepEqual(
      readFileSync(join(kycDir, files.find((f) => f.endsWith('.png')) ?? '')),
      PNG,
    );

    const pending = record(
      (await agent.get('/api/kyc').expect(200)).body,
      'kyc',
    );
    assert.equal(pending.status, 'PENDING');
    assert.equal(pending.documentCount, 2);
    assert.equal(pending.pendingCount, 2);
    const bootstrap = record(
      (await agent.get('/api/bootstrap').expect(200)).body,
      'b',
    );
    assert.equal(record(bootstrap.kyc, 'kyc').status, 'PENDING');

    const download = await agent
      .get(`/api/kyc/documents/${text(doc, 'documentId')}/file`)
      .buffer(true)
      .parse(binary);
    assert.equal(download.status, 200);
    assert.equal(download.headers['content-type'], 'image/png');
    assert.match(download.headers['content-disposition'], /passport\.png/);
    assert.deepEqual(download.body, PNG);

    // Another client cannot read it; an administrator can.
    const stranger = await openClient('Kyc Stranger');
    const strangerAgent = request.agent(app.getHttpServer());
    await strangerAgent
      .post('/api/auth/login')
      .send({ email: stranger.email, password: stranger.signInPassword })
      .expect(201);
    await strangerAgent
      .get(`/api/kyc/documents/${text(doc, 'documentId')}/file`)
      .expect(404);
    await admin
      .get(`/api/kyc/documents/${text(doc, 'documentId')}/file`)
      .expect(200);

    // Clients cannot decide; administrators cannot upload for a client.
    await agent
      .post(`/api/clients/${client.accountId}/kyc/decision`)
      .send({ decision: 'APPROVED' })
      .expect(403);
    await admin
      .post('/api/kyc/documents')
      .field('kind', 'PASSPORT')
      .attach('file', PNG, 'admin.png')
      .expect(403);
    await admin.get('/api/kyc').expect(403);

    const adminView = record(
      (await admin.get(`/api/clients/${client.accountId}/kyc`).expect(200))
        .body,
      'admin kyc',
    );
    assert.equal(adminView.status, 'PENDING');
    const detail = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'detail',
    );
    assert.equal(record(detail.kyc, 'kyc').status, 'PENDING');
    assert.ok(
      Array.isArray(detail.submissions) && detail.submissions.length === 2,
    );

    const noReason = await admin
      .post(`/api/clients/${client.accountId}/kyc/decision`)
      .send({ decision: 'REJECTED' });
    assert.equal(noReason.status, 422);
    const badDecision = await admin
      .post(`/api/clients/${client.accountId}/kyc/decision`)
      .send({ decision: 'MAYBE' });
    assert.equal(badDecision.status, 422);
    await admin
      .post(`/api/clients/${stranger.accountId}/kyc/decision`)
      .send({ decision: 'APPROVED' })
      .expect(422);

    const rejected = record(
      (
        await admin
          .post(`/api/clients/${client.accountId}/kyc/decision`)
          .send({
            decision: 'REJECTED',
            reason: 'The passport scan is blurred.',
          })
          .expect(201)
      ).body,
      'rejected',
    );
    assert.equal(rejected.status, 'Rejected');
    const afterReject = record(
      (await agent.get('/api/kyc').expect(200)).body,
      'kyc',
    );
    assert.equal(afterReject.status, 'REJECTED');
    assert.equal(afterReject.reason, 'The passport scan is blurred.');
    assert.equal(afterReject.pendingCount, 0);
    const notes = record(
      (await agent.get('/api/notifications').expect(200)).body,
      'notes',
    );
    assert.ok(
      (notes.items as Record<string, unknown>[]).some((item) =>
        String(item.body).includes('blurred'),
      ),
    );
    const sameAgain = await admin
      .post(`/api/clients/${client.accountId}/kyc/decision`)
      .send({ decision: 'REJECTED', reason: 'Again' });
    assert.equal(sameAgain.status, 422);

    await agent
      .post('/api/kyc/documents')
      .field('kind', 'PASSPORT')
      .attach('file', PNG, 'passport-2.png')
      .expect(201);
    const resubmitted = record(
      (await agent.get('/api/kyc').expect(200)).body,
      'kyc',
    );
    assert.equal(resubmitted.status, 'PENDING');
    assert.equal(resubmitted.pendingCount, 1);
    await admin
      .post(`/api/clients/${client.accountId}/kyc/decision`)
      .send({ decision: 'APPROVED' })
      .expect(201);
    const approved = record(
      (await agent.get('/api/kyc').expect(200)).body,
      'kyc',
    );
    assert.equal(approved.status, 'APPROVED');
    const requirements = approved.requirements as Record<string, unknown>[];
    assert.equal(
      requirements.find((r) => r.key === 'identity')?.status,
      'APPROVED',
    );
    assert.equal(
      requirements.find((r) => r.key === 'address')?.status,
      'REJECTED',
    );
    const persisted = record(
      (await admin.get(`/api/clients/${client.accountId}/kyc`).expect(200))
        .body,
      'kyc',
    );
    assert.equal(persisted.status, 'APPROVED');
    assert.ok(persisted.decidedAt);
    const connection = app.get<Connection>(getConnectionToken());
    const raw = await connection
      .collection('accounts')
      .findOne({ accountId: client.accountId });
    assert.equal(raw?.kycStatus, 'APPROVED');
    assert.equal(
      raw?.kycDecidedBy,
      text(record((await admin.get('/api/account')).body, 'me'), 'accountId'),
    );
  });

  it('downloads a real PDF statement for the owner and for an administrator', async () => {
    const client = await openClient('Statement Person');
    await approveKyc(client.accountId);
    await admin
      .post('/api/transactions')
      .send({
        clientId: client.accountId,
        type: 'DEPOSIT',
        amount: 120.5,
        status: 'COMPLETED',
      })
      .expect(201);
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);

    const latest = await agent
      .get('/api/statements/latest')
      .buffer(true)
      .parse(binary);
    assert.equal(latest.status, 200);
    assert.equal(latest.headers['content-type'], 'application/pdf');
    assert.match(
      latest.headers['content-disposition'],
      /attachment; filename="statement-\d{4}-\d{4}-\d{2}-\d{2}\.pdf"/,
    );
    const bytes = latest.body as Buffer;
    assert.ok(Buffer.isBuffer(bytes) && bytes.length > 500);
    assert.equal(Number(latest.headers['content-length']), bytes.length);
    const report = inspectPdf(bytes);
    assert.equal(report.header, '%PDF-1.4');
    assert.equal(report.xrefValid, true);
    assert.equal(report.offsetsValid, true);
    assert.equal(report.trailerHasRoot, true);
    assert.equal(report.endsWithEof, true);
    const content = bytes.toString('latin1');
    assert.ok(
      content.includes('(Statement Person)'),
      'holder name is in the PDF',
    );
    assert.ok(content.includes('120.50'), 'deposit amount is in the PDF');
    assert.ok(content.includes('DEP-1001'), 'deposit reference is in the PDF');
    assert.ok(!content.includes('passwordHash'));

    const opening = await agent
      .get('/api/documents/account-opening/pdf')
      .buffer(true)
      .parse(binary);
    assert.equal(opening.status, 200);
    assert.match(opening.headers['content-disposition'], /account-opening-/);
    assert.equal(inspectPdf(opening.body as Buffer).xrefValid, true);
    assert.ok(
      (opening.body as Buffer)
        .toString('latin1')
        .includes('(Account opening confirmation)'),
    );
    await agent.get('/api/documents/missing-doc/pdf').expect(404);

    const adminCopy = await admin
      .get(`/api/clients/${client.accountId}/documents/statement/pdf`)
      .buffer(true)
      .parse(binary);
    assert.equal(adminCopy.status, 200);
    assert.equal(adminCopy.headers['content-type'], 'application/pdf');
    const listed = await admin
      .get(`/api/clients/${client.accountId}/documents`)
      .expect(200);
    assert.ok(Array.isArray(listed.body) && listed.body.length === 1);
    await agent
      .get(`/api/clients/${client.accountId}/documents/statement/pdf`)
      .expect(403);
    await admin
      .get('/api/clients/00000000/documents/statement/pdf')
      .expect(404);
    await request(app.getHttpServer())
      .get('/api/statements/latest')
      .expect(401);
  });

  it('rejects client funding writes and lets an administrator move cash', async () => {
    const client = await openClient('Funding Person');
    const other = await openClient('Funding Other');
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    const otherAgent = request.agent(app.getHttpServer());
    await otherAgent
      .post('/api/auth/login')
      .send({ email: other.email, password: other.signInPassword })
      .expect(201);

    const refused = await agent
      .post('/api/funding/requests')
      .send({ type: 'DEPOSIT', amount: 12 });
    assert.equal(refused.status, 403);
    assert.match(
      text(record(refused.body, 'refused'), 'message'),
      /administrator/i,
    );
    await agent
      .post('/api/allocations/requests')
      .send({ key: 'trading', amount: 10, direction: 'in' })
      .expect(403);
    await agent.post('/api/funding/requests/DEP-1001/cancel').expect(403);
    await agent.post('/api/funding/deposits').send({ amount: 10 }).expect(403);
    await agent
      .post('/api/funding/withdrawals')
      .send({ amount: 10 })
      .expect(403);
    await agent
      .post('/api/investments/trading/transfers')
      .send({ amount: 10, direction: 'in' })
      .expect(403);
    await agent
      .post('/api/transactions')
      .send({ clientId: client.accountId, type: 'DEPOSIT', amount: 10 })
      .expect(403);
    await agent
      .post('/api/investments')
      .send({
        clientId: client.accountId,
        name: 'Nope',
        type: 'Note',
        amount: 1,
      })
      .expect(403);
    await agent
      .patch('/api/investments/missing')
      .send({ amount: 1 })
      .expect(403);
    await agent
      .patch('/api/transactions/DEP-1001')
      .send({ status: 'COMPLETED' })
      .expect(403);
    await admin
      .post('/api/funding/requests')
      .send({ type: 'DEPOSIT', amount: 10 })
      .expect(403);
    await admin
      .post('/api/allocations/requests')
      .send({ key: 'trading', amount: 10, direction: 'in' })
      .expect(403);
    await admin.get('/api/funding/requests').expect(403);

    const blocked = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'DEPOSIT',
      amount: 100,
      status: 'COMPLETED',
    });
    assert.equal(blocked.status, 422);
    assert.equal(record(blocked.body, 'blocked').code, 'KYC_REQUIRED');
    const untouched = record(
      (await agent.get('/api/account').expect(200)).body,
      'untouched',
    );
    assert.equal(amountOf(record(untouched.summary, 's'), 'availableCash'), 0);

    await approveKyc(client.accountId);
    await approveKyc(other.accountId);

    const pending = record(
      (
        await admin
          .post('/api/transactions')
          .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 100,
            status: 'PENDING',
          })
          .expect(201)
      ).body,
      'pending',
    );
    const depositRef = text(pending, 'reference');
    assert.match(depositRef, /^DEP-\d+$/);
    const waiting = record(
      (await agent.get('/api/account').expect(200)).body,
      'waiting',
    );
    assert.equal(amountOf(record(waiting.summary, 's'), 'availableCash'), 0);
    const mine = await agent.get('/api/funding/requests').expect(200);
    assert.ok(Array.isArray(mine.body) && mine.body.length === 1);
    await otherAgent.get(`/api/transactions/${depositRef}`).expect(404);
    await otherAgent
      .post(`/api/funding/requests/${depositRef}/cancel`)
      .expect(403);

    await admin
      .post('/api/transactions')
      .send({
        clientId: other.accountId,
        type: 'DEPOSIT',
        amount: 5,
        status: 'PENDING',
      })
      .expect(201);
    const ambiguous = await admin
      .patch(`/api/transactions/${depositRef}`)
      .send({ status: 'COMPLETED' });
    assert.equal(ambiguous.status, 409);

    const approved = record(
      (
        await admin
          .patch(`/api/transactions/${depositRef}`)
          .send({ status: 'COMPLETED', clientId: client.accountId })
          .expect(200)
      ).body,
      'approved',
    );
    assert.equal(approved.status, 'COMPLETED');
    const funded = record(
      (await agent.get('/api/account').expect(200)).body,
      'funded',
    );
    assert.equal(amountOf(record(funded.summary, 's'), 'availableCash'), 100);
    const otherAccount = record(
      (await otherAgent.get('/api/account').expect(200)).body,
      'other',
    );
    assert.equal(
      amountOf(record(otherAccount.summary, 's'), 'availableCash'),
      0,
    );
    await admin
      .patch(`/api/transactions/${depositRef}`)
      .send({ status: 'COMPLETED', clientId: client.accountId })
      .expect(200);
    const stillFunded = record(
      (await agent.get('/api/account').expect(200)).body,
      'still',
    );
    assert.equal(
      amountOf(record(stillFunded.summary, 's'), 'availableCash'),
      100,
    );
    const illegal = await admin
      .patch(`/api/transactions/${depositRef}`)
      .send({ status: 'PENDING', clientId: client.accountId });
    assert.equal(illegal.status, 422);

    const allocation = record(
      (
        await admin
          .post('/api/transactions')
          .send({
            clientId: client.accountId,
            type: 'INVESTMENT_PURCHASE',
            amount: 60,
            investmentId: 'trading',
            status: 'COMPLETED',
          })
          .expect(201)
      ).body,
      'allocation',
    );
    const after = record(
      (await agent.get('/api/portfolio').expect(200)).body,
      'portfolio',
    );
    const trading = (after.investments as Record<string, unknown>[]).find(
      (item) => item.key === 'trading',
    );
    assert.equal(trading?.currentValue, 60);
    assert.equal(amountOf(record(after.summary, 's'), 'availableCash'), 40);
    assert.equal(amountOf(record(after.summary, 's'), 'currentBalance'), 100);

    const withdrawal = record(
      (
        await admin
          .post('/api/transactions')
          .send({
            clientId: client.accountId,
            type: 'WITHDRAWAL',
            amount: 30,
            status: 'PENDING',
          })
          .expect(201)
      ).body,
      'withdrawal',
    );
    await admin
      .patch(`/api/transactions/${text(withdrawal, 'reference')}`)
      .send({ status: 'CANCELLED', clientId: client.accountId })
      .expect(200);
    const unchanged = record(
      (await agent.get('/api/account').expect(200)).body,
      'unchanged',
    );
    assert.equal(amountOf(record(unchanged.summary, 's'), 'availableCash'), 40);
    const closed = await admin
      .patch(`/api/transactions/${text(withdrawal, 'reference')}`)
      .send({ status: 'COMPLETED', clientId: client.accountId });
    assert.equal(closed.status, 422);

    const second = record(
      (
        await admin
          .post('/api/transactions')
          .send({
            clientId: client.accountId,
            type: 'WITHDRAWAL',
            amount: 40,
            status: 'PENDING',
          })
          .expect(201)
      ).body,
      'second withdrawal',
    );
    await admin
      .post('/api/transactions')
      .send({
        clientId: client.accountId,
        type: 'INVESTMENT_PURCHASE',
        amount: 40,
        investmentId: 'bonds',
        status: 'COMPLETED',
      })
      .expect(201);
    const unaffordable = await admin
      .patch(`/api/transactions/${text(second, 'reference')}`)
      .send({ status: 'COMPLETED', clientId: client.accountId });
    assert.equal(unaffordable.status, 422);
    assert.match(
      text(record(unaffordable.body, 'u'), 'message'),
      /enough available cash/,
    );
    const broke = record(
      (await agent.get('/api/portfolio').expect(200)).body,
      'broke',
    );
    assert.equal(amountOf(record(broke.summary, 's'), 'availableCash'), 0);
    assert.equal(amountOf(record(broke.summary, 's'), 'currentBalance'), 100);

    await agent.get('/api/portfolio').expect(200);
    await agent.get('/api/transactions').expect(200);
    await agent.get('/api/documents').expect(200);
    await agent.get('/api/kyc').expect(200);
    await agent.get('/api/investments').expect(200);
    const audits = record(
      (
        await admin
          .get(`/api/audit-logs?clientId=${text(allocation, 'reference')}`)
          .expect(200)
      ).body,
      'audits',
    );
    assert.ok((audits.items as unknown[]).length >= 1);
  });

  it('blocks assignments until KYC is approved and cash is available', async () => {
    const client = await openClient('Rules Person');
    const stranger = await openClient('Rules Stranger');
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    const other = request.agent(app.getHttpServer());
    await other
      .post('/api/auth/login')
      .send({ email: stranger.email, password: stranger.signInPassword })
      .expect(201);

    const fresh = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'DEPOSIT',
      amount: 25,
      status: 'COMPLETED',
    });
    assert.equal(fresh.status, 422);
    assert.match(text(record(fresh.body, 'fresh'), 'message'), /NOT_SUBMITTED/);
    const noAsset = await admin.post('/api/investments').send({
      clientId: client.accountId,
      name: 'Blocked note',
      type: 'Note',
      amount: 10,
    });
    assert.equal(noAsset.status, 422);
    assert.equal(record(noAsset.body, 'asset').code, 'KYC_REQUIRED');

    await agent
      .post('/api/kyc/documents')
      .field('kind', 'PASSPORT')
      .attach('file', PNG, 'passport.png')
      .expect(201);
    const pending = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'DEPOSIT',
      amount: 25,
      status: 'COMPLETED',
    });
    assert.equal(pending.status, 422);
    assert.match(text(record(pending.body, 'pending'), 'message'), /PENDING/);
    const alerts = record(
      (await admin.get('/api/notifications').expect(200)).body,
      'alerts',
    );
    const alertItems = alerts.items as Record<string, unknown>[];
    assert.ok(
      alertItems.some((item) => item.title === 'Identity documents submitted'),
    );
    assert.ok(alertItems.some((item) => item.title === 'Assignment blocked'));

    await admin
      .post(`/api/clients/${client.accountId}/kyc/decision`)
      .send({ decision: 'REJECTED', reason: 'The photo is unreadable.' })
      .expect(201);
    const rejected = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'DEPOSIT',
      amount: 25,
      status: 'COMPLETED',
    });
    assert.equal(rejected.status, 422);
    assert.match(
      text(record(rejected.body, 'rejected'), 'message'),
      /REJECTED/,
    );

    await agent
      .post('/api/kyc/documents')
      .field('kind', 'PASSPORT')
      .attach('file', PNG, 'passport.png')
      .expect(201);
    await admin
      .post(`/api/clients/${client.accountId}/kyc/decision`)
      .send({ decision: 'APPROVED' })
      .expect(201);

    const draft = record(
      (
        await admin
          .post('/api/transactions')
          .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 15,
            status: 'DRAFT',
          })
          .expect(201)
      ).body,
      'draft',
    );
    assert.equal(draft.status, 'DRAFT');
    const beforeDraft = record(
      (await agent.get('/api/account').expect(200)).body,
      'before draft',
    );
    assert.equal(
      amountOf(record(beforeDraft.summary, 's'), 'availableCash'),
      0,
    );
    const zero = await admin.post('/api/investments').send({
      clientId: client.accountId,
      name: 'Unfunded note',
      type: 'Note',
      amount: 10,
    });
    assert.equal(zero.status, 422);
    assert.equal(record(zero.body, 'zero').code, 'INSUFFICIENT_CASH');
    const bond = record(
      (
        await admin
          .post('/api/bonds')
          .send({
            name: 'Rules gilt',
            code: `RG${client.accountId.slice(-4)}`,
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
    const stock = record(
      (
        await admin
          .post('/api/stocks')
          .send({
            symbol: `R${client.accountId.slice(-4)}`,
            companyName: 'Rules Co',
            currentPrice: 10,
            availableQuantity: 5,
          })
          .expect(201)
      ).body,
      'stock',
    );
    const bondDenied = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'BOND_PURCHASE',
      amount: 40,
      units: 4,
      bondId: text(bond, 'bondId'),
      status: 'COMPLETED',
    });
    assert.equal(bondDenied.status, 422);
    assert.equal(
      record(bondDenied.body, 'bond cash').code,
      'INSUFFICIENT_CASH',
    );
    const stockDenied = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'INVESTMENT_PURCHASE',
      amount: 20,
      units: 2,
      stockId: text(stock, 'stockId'),
      status: 'COMPLETED',
    });
    assert.equal(stockDenied.status, 422);
    assert.equal(
      record(stockDenied.body, 'stock cash').code,
      'INSUFFICIENT_CASH',
    );
    const reversedDraft = await admin
      .patch(`/api/transactions/${text(draft, 'reference')}`)
      .send({ status: 'REVERSED', clientId: client.accountId });
    assert.equal(reversedDraft.status, 422);
    await admin
      .patch(`/api/transactions/${text(draft, 'reference')}`)
      .send({ status: 'COMPLETED', clientId: client.accountId })
      .expect(200);

    await admin
      .post('/api/transactions')
      .send({
        clientId: client.accountId,
        type: 'DEPOSIT',
        amount: 200,
        status: 'COMPLETED',
      })
      .expect(201);
    const created = record(
      (
        await admin
          .post('/api/investments')
          .send({
            clientId: client.accountId,
            name: 'Private note',
            type: 'Note',
            amount: 50,
          })
          .expect(201)
      ).body,
      'investment',
    );
    assert.equal(amountOf(created, 'amount'), 50);
    const bondBuy = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'BOND_PURCHASE',
      amount: 40,
      units: 4,
      bondId: text(bond, 'bondId'),
      status: 'COMPLETED',
    });
    assert.equal(bondBuy.status, 201);
    const stockBuy = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'INVESTMENT_PURCHASE',
      amount: 20,
      units: 2,
      stockId: text(stock, 'stockId'),
      status: 'COMPLETED',
    });
    assert.equal(stockBuy.status, 201);
    await assertReconciled(client.accountId);
    const held = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'held',
    );
    assert.equal(amountOf(record(held.client, 'c'), 'availableCash'), 105);
    assert.equal(
      amountOf(
        record((held.bonds as Record<string, unknown>[])[0], 'bond'),
        'amount',
      ),
      40,
    );
    assert.equal(
      amountOf(
        record((held.stocks as Record<string, unknown>[])[0], 'stock'),
        'units',
      ),
      2,
    );
    const note = (held.investments as Record<string, unknown>[]).find(
      (item) => item.investmentId === text(created, 'investmentId'),
    );
    assert.equal(note?.currentValue, 50);

    const ledger = record(
      (
        await admin
          .get(`/api/transactions?clientId=${client.accountId}&limit=20`)
          .expect(200)
      ).body,
      'ledger',
    );
    const purchase = (ledger.items as Record<string, unknown>[]).find(
      (item) =>
        item.type === 'INVESTMENT_PURCHASE' &&
        item.relatedInvestmentId === text(created, 'key'),
    );
    assert.ok(purchase);
    const historyBefore = (ledger.items as unknown[]).length;
    await admin
      .patch(`/api/transactions/${text(purchase, 'reference')}`)
      .send({ status: 'REVERSED', clientId: client.accountId })
      .expect(200);
    const restored = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'restored',
    );
    assert.equal(amountOf(record(restored.client, 'c'), 'availableCash'), 155);
    const restoredNote = (
      restored.investments as Record<string, unknown>[]
    ).find((item) => item.investmentId === text(created, 'investmentId'));
    assert.equal(restoredNote?.currentValue, 0);
    const afterReverse = record(
      (
        await admin
          .get(`/api/transactions?clientId=${client.accountId}&limit=20`)
          .expect(200)
      ).body,
      'after reverse',
    );
    assert.ok((afterReverse.items as unknown[]).length >= historyBefore);
    const reversedRow = (afterReverse.items as Record<string, unknown>[]).find(
      (item) => item.reference === text(purchase, 'reference'),
    );
    assert.equal(reversedRow?.status, 'REVERSED');
    await assertReconciled(client.accountId);

    const ownDoc = record(
      (
        await agent
          .post('/api/kyc/documents')
          .field('kind', 'PROOF_OF_ADDRESS')
          .attach('file', PDF_BYTES, 'bill.pdf')
          .expect(201)
      ).body,
      'upload',
    );
    const documentId = text(record(ownDoc.document, 'document'), 'documentId');
    await other.get(`/api/kyc/documents/${documentId}/file`).expect(404);
    await admin.get(`/api/kyc/documents/${documentId}/file`).expect(200);
    await agent.get('/api/documents/account-opening').expect(200);
    await other.get('/api/documents/account-opening').expect(200);
    await other
      .get(`/api/transactions/${text(purchase, 'reference')}`)
      .expect(404);
    await other
      .get(`/api/investments/${text(created, 'investmentId')}`)
      .expect(404);
    await other.get(`/api/clients/${client.accountId}`).expect(403);
    await other.get(`/api/clients/${client.accountId}/documents`).expect(403);
    await other.get('/api/kyc/documents/kyc-does-not-exist/file').expect(404);

    await admin
      .patch(`/api/clients/${client.accountId}`)
      .send({ status: 'Suspended' })
      .expect(200);
    const suspended = await admin.post('/api/transactions').send({
      clientId: client.accountId,
      type: 'DEPOSIT',
      amount: 5,
      status: 'COMPLETED',
    });
    assert.equal(suspended.status, 422);
    assert.equal(
      record(suspended.body, 'suspended').code,
      'ACCOUNT_NOT_ACTIVE',
    );
    const frozen = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'frozen',
    );
    assert.equal(amountOf(record(frozen.client, 'c'), 'availableCash'), 155);

    const current = request.agent(app.getHttpServer());
    const extra = request.agent(app.getHttpServer());
    await admin
      .patch(`/api/clients/${stranger.accountId}`)
      .send({ status: 'Active' })
      .expect(200);
    await current
      .post('/api/auth/login')
      .send({ email: stranger.email, password: stranger.signInPassword })
      .expect(201);
    await extra
      .post('/api/auth/login')
      .send({ email: stranger.email, password: stranger.signInPassword })
      .expect(201);
    const signedOut = record(
      (await current.post('/api/auth/sessions/revoke-others').expect(201)).body,
      'sessions',
    );
    assert.ok(amountOf(signedOut, 'revoked') >= 1);
    const otherSession = await extra.get('/api/bootstrap');
    assert.equal(otherSession.status, 200);
    assert.equal(record(otherSession.body, 'other session').signedIn, false);
    await extra.get('/api/account').expect(401);
    await current.get('/api/bootstrap').expect(200);
    await current
      .post('/api/security/password')
      .send({ password: 'Changed-42', confirm: 'Changed-42' })
      .expect(201);
    const afterPassword = await extra.get('/api/bootstrap');
    assert.equal(afterPassword.status, 200);
    assert.equal(record(afterPassword.body, 'after password').signedIn, false);
    await extra.get('/api/account').expect(401);
    await current.get('/api/bootstrap').expect(200);
    const passwordAudits = record(
      (
        await admin
          .get(`/api/audit-logs?clientId=${stranger.accountId}&limit=20`)
          .expect(200)
      ).body,
      'password audits',
    );
    assert.ok(
      (passwordAudits.items as Record<string, unknown>[]).some(
        (item) => item.action === 'PASSWORD_CHANGED',
      ),
    );
    const enrolled = record(
      (await current.post('/api/auth/mfa/enroll').expect(201)).body,
      'enrol',
    );
    await current
      .post('/api/auth/mfa/verify')
      .send({ code: totp(text(enrolled, 'secret')) })
      .expect(201);
    const mfa = record(
      (await current.get('/api/auth/mfa').expect(200)).body,
      'mfa',
    );
    assert.equal(mfa.enrolled, true);
    assert.equal(mfa.available, true);
  });

  it('keeps the login email until the verification token is confirmed', async () => {
    const client = await openClient('Email Person');
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);

    const host = process.env.MAIL_HOST;
    delete process.env.MAIL_HOST;
    try {
      const refused = await agent
        .patch('/api/account')
        .send({ email: 'new.address@example.test' });
      assert.equal(refused.status, 503);
      assert.match(
        text(record(refused.body, 'mail'), 'message'),
        /login email was not changed/,
      );
    } finally {
      process.env.MAIL_HOST = host;
    }
    const unchanged = record(
      (await agent.get('/api/account').expect(200)).body,
      'unchanged email',
    );
    assert.equal(text(unchanged, 'email'), client.email);
    assert.equal(text(unchanged, 'pendingEmail'), '');
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);

    const start = mails.length;
    const asked = await agent
      .patch('/api/account')
      .send({ email: 'new.address@example.test', firstName: 'Email' });
    assert.equal(asked.status, 200);
    const askedBody = record(asked.body, 'asked');
    assert.equal(askedBody.emailStatus, 'verification-sent');
    const profile = record(askedBody.account, 'profile');
    assert.equal(text(profile, 'email'), client.email);
    assert.equal(text(profile, 'pendingEmail'), 'new.address@example.test');
    assert.equal(text(profile, 'firstName'), 'Email');
    for (let tries = 0; tries < 50 && mails.length <= start; tries += 1) {
      await wait(100);
    }
    const sent = mails[mails.length - 1];
    assert.equal(sent.to, 'new.address@example.test');
    const token = decodeMail(sent.body).match(
      /verify-email\?token=([0-9a-f]{64})/,
    )?.[1];
    assert.ok(token);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'new.address@example.test',
        password: client.signInPassword,
      })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);

    const confirmed = await request(app.getHttpServer())
      .post('/api/auth/email/confirm')
      .send({ token });
    assert.equal(confirmed.status, 201);
    assert.equal(
      text(record(confirmed.body, 'confirmed'), 'email'),
      'new.address@example.test',
    );
    const reused = await request(app.getHttpServer())
      .post('/api/auth/email/confirm')
      .send({ token });
    assert.equal(reused.status, 410);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'new.address@example.test',
        password: client.signInPassword,
      })
      .expect(201);
    const connection = app.get<Connection>(getConnectionToken());
    const stored = await connection
      .collection('email_changes')
      .find({ accountId: client.accountId })
      .toArray();
    assert.equal(
      stored.some((row) => row.tokenHash === token),
      false,
      'raw token is not stored',
    );
  });

  it('emails the temporary password the administrator typed', async () => {
    const typed = 'Tester@321';
    const start = mails.length;
    const email = 'welcome.person@example.test';
    const omitted = await admin.post('/api/clients').send({
      name: 'Missing Password',
      email: 'missing.password@example.test',
    });
    assert.equal(omitted.status, 422);
    const blank = await admin.post('/api/clients').send({
      name: 'Blank Password',
      email: 'blank.password@example.test',
      temporaryPassword: '   ',
    });
    assert.equal(blank.status, 422);
    assert.equal(mails.length, start);
    const created = record(
      (
        await admin
          .post('/api/clients')
          .send({
            name: 'Welcome Person',
            email,
            temporaryPassword: typed,
          })
          .expect(201)
      ).body,
      'created',
    );
    assert.equal(created.emailSent, true);
    assert.equal(created.password, undefined);
    assert.equal(created.passwordHash, undefined);
    assert.equal(created.temporaryPassword, undefined);
    assert.equal(JSON.stringify(created).includes(typed), false);
    for (
      let tries = 0;
      tries < 50 && !mails.slice(start).some((item) => item.to === email);
      tries += 1
    ) {
      await wait(50);
    }
    const mail = mails.slice(start).find((item) => item.to === email);
    assert.ok(mail);
    const decoded = decodeMail(mail.body);
    assert.equal(decoded.includes(`Temporary password: ${typed}`), true);
    assert.equal(decoded.includes(email), true);
    assert.equal(decoded.includes('Click to login'), true);
    assert.equal(decoded.includes('cid:welcome-header'), true);
    assert.equal(decoded.includes('<svg'), false);
    assert.equal(mail.body.includes('image/png'), true);
    assert.equal(decoded.includes('https://portal.example.test'), true);
    assert.equal(decoded.includes('https://portal.example.test/fsb/'), true);
    assert.equal(decoded.includes('Access Your Account'), true);
    assert.equal(decoded.includes('Do not share this link'), true);
    assert.equal(decoded.includes(`This link is for ${email}`), true);
    assert.equal(/expir/i.test(decoded), false);
    const accessToken = tokenFromMail(mail.body);
    assert.equal(JSON.stringify(created).includes(accessToken), false);
    const connection = app.get<Connection>(getConnectionToken());
    const storedLink = await connection.collection('magic_links').findOne({
      accountId: text(created, 'accountId'),
    });
    assert.ok(storedLink);
    assert.equal(storedLink.token, undefined);
    assert.equal(storedLink.expiresAt, undefined);
    assert.equal(storedLink.consumedAt, undefined);
    assert.equal(
      storedLink.tokenHash,
      createHash('sha256').update(accessToken).digest('hex'),
    );
    assert.equal(decoded.includes('FCA Registration Number 124704'), true);
    assert.equal(
      decoded.includes(['lordfarquhart', 'proton.me'].join('@')),
      false,
    );
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Not-the-one1' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: typed })
      .expect(201);

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email, password: typed })
      .expect(201);
    const beforeEdit = mails.length;
    await agent
      .patch('/api/account')
      .send({ firstName: 'Welcomed' })
      .expect(200);
    await wait(200);
    assert.equal(mails.length, beforeEdit);

    const port = process.env.MAIL_PORT;
    process.env.MAIL_PORT = '1';
    const linksBefore = await connection
      .collection('magic_links')
      .countDocuments();
    try {
      const failed = await admin.post('/api/clients').send({
        name: 'Mail Down Person',
        email: 'mail.down@example.test',
        temporaryPassword: CLIENT_PASSWORD,
      });
      assert.equal(failed.status, 502);
      assert.match(
        text(record(failed.body, 'failed'), 'message'),
        /No account was opened/,
      );
    } finally {
      process.env.MAIL_PORT = port;
    }
    const removed = await connection
      .collection('accounts')
      .findOne({ email: 'mail.down@example.test' });
    assert.equal(removed, null);
    assert.equal(
      await connection.collection('magic_links').countDocuments(),
      linksBefore,
    );
  });

  it('opens the account when mail is not configured', async () => {
    const typed = 'Tester@321';
    const email = 'no.mail@example.test';
    const host = process.env.MAIL_HOST;
    const from = process.env.MAIL_FROM;
    delete process.env.MAIL_HOST;
    delete process.env.MAIL_FROM;
    const start = mails.length;
    try {
      const created = await admin.post('/api/clients').send({
        name: 'No Mail Person',
        email,
        temporaryPassword: typed,
      });
      assert.equal(created.status, 201);
      const body = record(created.body, 'created without mail');
      assert.equal(body.emailSent, false);
      assert.equal(text(body, 'email'), email);
      assert.equal(body.password, undefined);
      assert.equal(body.passwordHash, undefined);
      assert.equal(body.temporaryPassword, undefined);
      assert.equal(JSON.stringify(body).includes(typed), false);
      const connection = app.get<Connection>(getConnectionToken());
      const stored = await connection.collection('accounts').findOne({ email });
      assert.ok(stored);
      assert.equal(stored.email, email);
      assert.equal(stored.pendingEmail ?? '', '');
      assert.notEqual(stored.passwordHash, typed);
      assert.equal(
        await connection
          .collection('magic_links')
          .countDocuments({ accountId: text(body, 'accountId') }),
        0,
      );
      const resent = await admin.post(
        `/api/clients/${text(body, 'accountId')}/invitation`,
      );
      assert.equal(resent.status, 200);
      assert.deepEqual(record(resent.body, 'resend without mail'), {
        emailSent: false,
      });
      assert.equal(JSON.stringify(resent.body).includes('/fsb/'), false);
      const session = request.agent(app.getHttpServer());
      await session
        .post('/api/auth/login')
        .send({ email, password: typed })
        .expect(201);
      const account = record(
        (await session.get('/api/account').expect(200)).body,
        'account',
      );
      assert.equal(text(account, 'email'), email);
      assert.equal(text(account, 'pendingEmail'), '');
      await session
        .post(`/api/clients/${text(body, 'accountId')}/invitation`)
        .expect(403);
    } finally {
      if (host === undefined) delete process.env.MAIL_HOST;
      else process.env.MAIL_HOST = host;
      if (from === undefined) delete process.env.MAIL_FROM;
      else process.env.MAIL_FROM = from;
    }
    assert.equal(
      mails.slice(start).some((item) => item.to === email),
      false,
    );
  });

  it('signs in again with the same magic link', async () => {
    const typed = 'Tester@321';
    const email = 'magic.person@example.test';
    const start = mails.length;
    const created = record(
      (
        await admin
          .post('/api/clients')
          .send({
            name: 'Magic Person',
            email,
            temporaryPassword: typed,
          })
          .expect(201)
      ).body,
      'magic client',
    );
    const mail = await waitForMail(email, start);
    const token = tokenFromMail(mail.body);
    assert.equal(JSON.stringify(created).includes(token), false);
    const connection = app.get<Connection>(getConnectionToken());
    const stored = await connection.collection('magic_links').findOne({
      accountId: text(created, 'accountId'),
    });
    assert.ok(stored);
    assert.equal(stored.expiresAt, undefined);
    assert.equal(stored.consumedAt, undefined);
    assert.equal(JSON.stringify(stored).includes(token), false);
    assert.equal(/expir/i.test(decodeMail(mail.body)), false);

    const unknown = await request(app.getHttpServer())
      .post('/api/auth/magic/consume')
      .send({ token: 'ab'.repeat(32) });
    assert.equal(unknown.status, 410);
    assert.equal(
      text(record(unknown.body, 'unknown link'), 'message'),
      'This sign-in link is no longer valid. Ask for a new one.',
    );

    const before = record(
      (await request(app.getHttpServer()).get('/api/bootstrap').expect(200))
        .body,
      'before access',
    );
    assert.equal(before.signedIn, false);
    assert.equal(before.recognized, false);

    const agent = request.agent(app.getHttpServer());
    const consumed = await agent
      .post('/api/auth/magic/consume')
      .send({ token });
    assert.equal(consumed.status, 200);
    assert.deepEqual(consumed.body, { ok: true });
    assert.equal(JSON.stringify(consumed.body).includes(token), false);
    const setCookie = cookieHeader(consumed);
    assert.match(setCookie, /citi_access=/);
    assert.doesNotMatch(setCookie, /citi_session=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.doesNotMatch(setCookie, /Domain=/i);
    assert.doesNotMatch(setCookie, /Secure/i);
    await agent.get('/api/account').expect(401);
    const allowed = record(
      (await agent.get('/api/bootstrap').expect(200)).body,
      'allowed',
    );
    assert.equal(allowed.signedIn, false);
    assert.equal(allowed.recognized, true);

    const second = request.agent(app.getHttpServer());
    const reused = await second.post('/api/auth/magic/consume').send({ token });
    assert.equal(reused.status, 200);
    assert.deepEqual(reused.body, { ok: true });
    await second.get('/api/account').expect(401);
    const kept = await connection.collection('magic_links').findOne({
      tokenHash: createHash('sha256').update(token).digest('hex'),
    });
    assert.ok(kept);
    assert.equal(kept.consumedAt, undefined);
    assert.equal(kept.expiresAt, undefined);

    await agent
      .post('/api/auth/login')
      .send({ email, password: typed })
      .expect(201);
    const signedIn = record(
      (await agent.get('/api/bootstrap').expect(200)).body,
      'signed in',
    );
    assert.equal(record(signedIn.session, 'session').signedIn, true);
    assert.equal(signedIn.recognized, true);
    assert.equal(
      text(
        record((await agent.get('/api/account').expect(200)).body, 'account'),
        'email',
      ),
      email,
    );
    const loggedOut = await agent.post('/api/auth/logout').expect(201);
    const cleared = cookieHeader(loggedOut);
    assert.match(cleared, /citi_session=/);
    assert.doesNotMatch(cleared, /citi_access=/);
    await agent.get('/api/account').expect(401);
    const returned = record(
      (await agent.get('/api/bootstrap').expect(200)).body,
      'returned',
    );
    assert.equal(returned.signedIn, false);
    assert.equal(returned.recognized, true);

    const client = request.agent(app.getHttpServer());
    await client
      .post('/api/auth/login')
      .send({ email, password: typed })
      .expect(201);
    await client
      .post(`/api/clients/${text(created, 'accountId')}/invitation`)
      .expect(403);

    const resendStart = mails.length;
    const resent = await admin
      .post(`/api/clients/${text(created, 'accountId')}/invitation`)
      .expect(200);
    assert.deepEqual(record(resent.body, 'resend'), { emailSent: true });
    const resentMail = await waitForMail(email, resendStart);
    const resentToken = tokenFromMail(resentMail.body);
    assert.notEqual(resentToken, token);
    assert.equal(/expir/i.test(decodeMail(resentMail.body)), false);
    assert.equal(JSON.stringify(resent.body).includes(resentToken), false);
    assert.equal(JSON.stringify(resent.body).includes(token), false);
    await request(app.getHttpServer())
      .post('/api/auth/magic/consume')
      .send({ token })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/magic/consume')
      .send({ token: resentToken })
      .expect(200);

    const quiet = mails.length;
    const missing = await request(app.getHttpServer())
      .post('/api/auth/magic/request')
      .send({ email: 'nobody@example.test' });
    assert.equal(missing.status, 200);
    assert.deepEqual(missing.body, { ok: true, found: false });
    await wait(200);
    assert.equal(mails.length, quiet);

    const askStart = mails.length;
    const asked = await request(app.getHttpServer())
      .post('/api/auth/magic/request')
      .send({ email });
    assert.equal(asked.status, 200);
    assert.deepEqual(asked.body, { ok: true, found: true });
    const askedMail = await waitForMail(email, askStart);
    const askedToken = tokenFromMail(askedMail.body);
    assert.notEqual(askedToken, resentToken);
    assert.equal(JSON.stringify(asked.body).includes(askedToken), false);
    await request(app.getHttpServer())
      .post('/api/auth/magic/consume')
      .send({ token: resentToken })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/magic/consume')
      .send({ token: askedToken })
      .expect(200);
  });

  it('applies a completed bond purchase to cash, the holding, and portfolio value', async () => {
    const client = await openClient('Bond Screen');
    await approveKyc(client.accountId);
    await admin
      .post('/api/transactions')
      .send({
        clientId: client.accountId,
        type: 'DEPOSIT',
        amount: 2500,
        status: 'COMPLETED',
      })
      .expect(201);
    const bond = record(
      (
        await admin
          .post('/api/bonds')
          .send({
            name: 'Treasury 2030',
            code: `T${client.accountId.slice(-6)}`,
            faceValue: 100,
            minimumInvestment: 100,
            couponRate: 2,
            totalAvailableUnits: 100,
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
        amount: 2000,
        units: 20,
        bondId: text(bond, 'bondId'),
        status: 'COMPLETED',
      })
      .expect(201);

    const view = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'client',
    );
    assert.equal(amountOf(record(view.client, 'client'), 'availableCash'), 500);
    const summary = record(record(view.client, 'client').summary, 'summary');
    assert.equal(amountOf(summary, 'activelyInvested'), 2000);
    assert.equal(amountOf(summary, 'currentBalance'), 2500);
    const named = (view.investments as Record<string, unknown>[]).find(
      (row) => row.name === 'Treasury 2030',
    );
    assert.ok(named);
    assert.equal(amountOf(named, 'amount'), 2000);
    const holding = (view.bonds as Record<string, unknown>[]).find(
      (row) => row.bondId === text(bond, 'bondId'),
    );
    assert.ok(holding);
    assert.equal(amountOf(holding, 'units'), 20);
    assert.equal(amountOf(holding, 'amount'), 2000);

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    const portfolio = record(
      (await agent.get('/api/portfolio').expect(200)).body,
      'portfolio',
    );
    assert.equal(
      amountOf(record(portfolio.summary, 'summary'), 'activelyInvested'),
      2000,
    );
    const card = (portfolio.investments as Record<string, unknown>[]).find(
      (row) => row.name === 'Treasury 2030',
    );
    assert.ok(card);
    assert.equal(amountOf(card, 'currentValue'), 2000);

    const second = record(
      (
        await admin
          .post('/api/bonds')
          .send({
            name: 'Repair Gilt',
            code: `R${client.accountId.slice(-6)}`,
            faceValue: 100,
            minimumInvestment: 100,
            couponRate: 1,
            totalAvailableUnits: 50,
            status: 'ACTIVE',
          })
          .expect(201)
      ).body,
      'second bond',
    );
    const connection = app.get<Connection>(getConnectionToken());
    await connection.collection('transactions').insertOne({
      accountId: client.accountId,
      clientId: client.accountId,
      reference: `BON-REPAIR-${client.accountId}`,
      transactionId: `BON-REPAIR-${client.accountId}`,
      title: 'Bond purchase',
      account: 'Cash',
      investment: text(second, 'bondId'),
      dateLabel: '7 Oct',
      sortKey: '2026-10-07',
      status: 'COMPLETED',
      amount: poundsToPence(-300),
      balanceAfter: 0,
      moneyUnit: 'pence',
      method: 'Administrator',
      icon: 'up',
      recent: true,
      deposit: false,
      funding: true,
      type: 'BOND_PURCHASE',
      relatedBondId: text(second, 'bondId'),
      relatedInvestmentId: '',
      relatedStockId: '',
      applied: false,
      units: 3,
      currency: 'GBP',
      description: '',
      notes: '',
      createdBy: 'test',
      updatedBy: 'test',
    });
    await connection.collection('transactions').insertOne({
      accountId: client.accountId,
      clientId: client.accountId,
      reference: `BON-NOBOND-${client.accountId}`,
      transactionId: `BON-NOBOND-${client.accountId}`,
      title: 'Bond purchase',
      account: 'Cash',
      investment: 'Cash account',
      dateLabel: '7 Oct',
      sortKey: '2026-10-07',
      status: 'COMPLETED',
      amount: poundsToPence(-50),
      balanceAfter: 0,
      moneyUnit: 'pence',
      method: 'Administrator',
      icon: 'up',
      recent: true,
      deposit: false,
      funding: true,
      type: 'BOND_PURCHASE',
      relatedBondId: '',
      relatedInvestmentId: '',
      relatedStockId: '',
      applied: false,
      units: 1,
      currency: 'GBP',
      description: '',
      notes: '',
      createdBy: 'test',
      updatedBy: 'test',
    });
    const repaired = await app.get(AdminService).repairUnappliedBondPurchases();
    assert.equal(repaired, 1);
    const after = record(
      (await admin.get(`/api/clients/${client.accountId}`).expect(200)).body,
      'after repair',
    );
    assert.equal(
      amountOf(record(after.client, 'client'), 'availableCash'),
      200,
    );
    const repairedHolding = (after.bonds as Record<string, unknown>[]).find(
      (row) => row.bondId === text(second, 'bondId'),
    );
    assert.ok(repairedHolding);
    assert.equal(amountOf(repairedHolding, 'amount'), 300);
    assert.equal(amountOf(repairedHolding, 'units'), 3);
    const repairedName = (after.investments as Record<string, unknown>[]).find(
      (row) => row.name === 'Repair Gilt',
    );
    assert.ok(repairedName);
    assert.equal(amountOf(repairedName, 'amount'), 300);
    const totals = record(record(after.client, 'client').summary, 'summary');
    assert.equal(amountOf(totals, 'activelyInvested'), 2300);
    assert.equal(amountOf(totals, 'currentBalance'), 2500);
    const ignored = await connection
      .collection('transactions')
      .findOne({ reference: `BON-NOBOND-${client.accountId}` });
    assert.equal(ignored?.applied, false);
  });

  it('shows a completed bond purchase on the bonds product detail', async () => {
    const client = await openClient('Bonds Detail');
    await approveKyc(client.accountId);
    await admin
      .post('/api/transactions')
      .send({
        clientId: client.accountId,
        type: 'DEPOSIT',
        amount: 1000,
        status: 'COMPLETED',
      })
      .expect(201);
    const bond = record(
      (
        await admin
          .post('/api/bonds')
          .send({
            name: 'Apple 7.50% Test Bond',
            code: `A${client.accountId.slice(-6)}`,
            faceValue: 100,
            minimumInvestment: 100,
            couponRate: 7.5,
            totalAvailableUnits: 20,
            status: 'ACTIVE',
          })
          .expect(201)
      ).body,
      'bond',
    );
    const purchase = record(
      (
        await admin
          .post('/api/transactions')
          .send({
            clientId: client.accountId,
            type: 'BOND_PURCHASE',
            amount: 1000,
            units: 10,
            bondId: text(bond, 'bondId'),
            status: 'COMPLETED',
          })
          .expect(201)
      ).body,
      'purchase',
    );
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: client.email, password: client.signInPassword })
      .expect(201);
    const detail = record(
      (await agent.get('/api/investments/bonds').expect(200)).body,
      'bonds',
    );
    assert.equal(text(detail, 'key'), 'bonds');
    assert.equal(text(detail, 'name'), 'Bond investments');
    assert.equal(amountOf(detail, 'currentValue'), 1000);
    assert.equal(amountOf(detail, 'invested'), 1000);
    assert.equal(amountOf(detail, 'weight'), 100);
    const activity = detail.activity as Record<string, unknown>[];
    const row = activity.find(
      (item) => item.reference === text(purchase, 'reference'),
    );
    assert.ok(row);
    assert.equal(Math.abs(amountOf(row, 'amount')), 1000);
    assert.equal(text(row, 'investment'), 'Bond investments');
    const upper = record(
      (await agent.get('/api/investments/BONDS').expect(200)).body,
      'BONDS',
    );
    assert.equal(amountOf(upper, 'currentValue'), 1000);
    const deposits = record(
      (await agent.get('/api/investments/deposits').expect(200)).body,
      'deposits',
    );
    assert.equal(amountOf(deposits, 'currentValue'), 0);
    assert.equal(deposits.activity, undefined);
    const trading = record(
      (await agent.get('/api/investments/trading').expect(200)).body,
      'trading',
    );
    assert.equal(amountOf(trading, 'currentValue'), 0);
    const listed = (await agent.get('/api/transactions').expect(200))
      .body as Record<string, unknown>[];
    const seen = listed.find(
      (item) => item.reference === text(purchase, 'reference'),
    );
    assert.ok(seen);
    assert.equal(text(seen, 'investment'), 'Bond investments');
  });

  async function approveKyc(accountId: string) {
    const connection = app.get<Connection>(getConnectionToken());
    await connection
      .collection('accounts')
      .updateOne({ accountId }, { $set: { kycStatus: 'APPROVED' } });
  }

  async function assertReconciled(accountId: string) {
    const body = record(
      (await admin.get(`/api/clients/${accountId}`).expect(200)).body,
      'reconcile',
    );
    const client = record(body.client, 'client');
    const cash = amountOf(client, 'availableCash');
    const investments = body.investments as Record<string, unknown>[];
    const invested = investments.reduce(
      (sum, row) => sum + amountOf(row, 'currentValue'),
      0,
    );
    const summary = record(client.summary, 'summary');
    assert.equal(amountOf(summary, 'availableCash'), cash);
    assert.equal(
      amountOf(summary, 'activelyInvested'),
      Math.round(invested * 100) / 100,
    );
    assert.equal(
      amountOf(summary, 'currentBalance'),
      Math.round((cash + invested) * 100) / 100,
    );
  }

  async function waitForMail(email: string, start: number): Promise<Mail> {
    for (
      let tries = 0;
      tries < 50 && !mails.slice(start).some((item) => item.to === email);
      tries += 1
    ) {
      await wait(50);
    }
    const mail = [...mails.slice(start)]
      .reverse()
      .find((item) => item.to === email);
    assert.ok(mail, `mail for ${email}`);
    return mail;
  }

  async function openClient(name: string) {
    clientSequence += 1;
    const email = `workflow.${clientSequence}@example.test`;
    const response = await admin
      .post('/api/clients')
      .send({ name, email, temporaryPassword: CLIENT_PASSWORD })
      .expect(201);
    const body = record(response.body, 'opened account');
    return {
      accountId: text(body, 'accountId'),
      email: text(body, 'email'),
      signInPassword: CLIENT_PASSWORD,
    };
  }

  /** Moves the last accepted step back, as if a new 30-second window had started. */
  async function rewindStep(accountId: string) {
    const connection = app.get<Connection>(getConnectionToken());
    await connection
      .collection('accounts')
      .updateOne({ accountId }, { $set: { mfaLastStep: totpStep() - 5 } });
  }
});

function tokenFromMail(body: string): string {
  const match = decodeMail(body).match(/\/fsb\/([0-9a-f]{64})/);
  assert.ok(match, 'access link is in the email');
  return match[1];
}

function cookieHeader(response: request.Response): string {
  const value = response.headers['set-cookie'];
  return Array.isArray(value) ? value.join('\n') : String(value ?? '');
}

/** Undo quoted-printable so a long link can be read back from the message. */
function decodeMail(body: string): string {
  return body
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
}

function binary(
  response: request.Response,
  callback: (error: Error | null, body: Buffer) => void,
) {
  const chunks: Buffer[] = [];
  const stream = response as unknown as NodeJS.ReadableStream;
  stream.on('data', (chunk: Buffer) => chunks.push(chunk));
  stream.on('end', () => callback(null, Buffer.concat(chunks)));
}
