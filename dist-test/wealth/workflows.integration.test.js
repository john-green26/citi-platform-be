"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const strict_1 = __importDefault(require("node:assert/strict"));
const node_fs_1 = require("node:fs");
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const node_test_1 = require("node:test");
const mongoose_1 = require("@nestjs/mongoose");
const testing_1 = require("@nestjs/testing");
const mongodb_memory_server_1 = require("mongodb-memory-server");
const smtp_server_1 = require("smtp-server");
const supertest_1 = __importDefault(require("supertest"));
const app_module_1 = require("../app.module");
const http_security_1 = require("../http-security");
const totp_1 = require("../auth/totp");
const pdf_1 = require("./pdf");
const ADMIN_EMAIL = 'admin@platform.com';
const ADMIN_PASSWORD = 'Harbour-42';
const CLIENT_PASSWORD = 'Harbour-42';
const TEST_DATABASE = 'citi-wealth-test';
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
function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj << >> endobj\n%%EOF\n');
(0, node_test_1.describe)('account workflows', () => {
    let replSet;
    let app;
    let admin;
    let smtp;
    let kycDir;
    const mails = [];
    let clientSequence = 0;
    (0, node_test_1.before)(async () => {
        replSet = await mongodb_memory_server_1.MongoMemoryReplSet.create({ replSet: { count: 1 } });
        kycDir = (0, node_fs_1.mkdtempSync)((0, node_path_1.join)((0, node_os_1.tmpdir)(), 'kyc-test-'));
        smtp = new smtp_server_1.SMTPServer({
            authOptional: true,
            disabledCommands: ['STARTTLS', 'AUTH'],
            onData(stream, session, callback) {
                const chunks = [];
                stream.on('data', (chunk) => chunks.push(chunk));
                stream.on('end', () => {
                    mails.push({
                        to: session.envelope.rcptTo.map((r) => r.address).join(','),
                        body: Buffer.concat(chunks).toString('utf8'),
                    });
                    callback();
                });
            },
        });
        await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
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
        process.env.KYC_STORAGE_DIR = kycDir;
        process.env.KYC_MAX_FILE_MB = '1';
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
        if (kycDir)
            (0, node_fs_1.rmSync)(kycDir, { recursive: true, force: true });
    });
    (0, node_test_1.it)('uses a separate test database', () => {
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        strict_1.default.equal(connection.db?.databaseName, TEST_DATABASE);
    });
    (0, node_test_1.it)('resets a password through an emailed single-use link that expires', async () => {
        const client = await openClient('Reset Person');
        const baseline = mails.length;
        const unknown = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/forgot-password')
            .send({ email: 'nobody@example.test' });
        strict_1.default.equal(unknown.status, 201);
        strict_1.default.equal(record(unknown.body, 'unknown').sent, true);
        strict_1.default.equal(mails.length, baseline);
        const asked = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/forgot-password')
            .send({ email: client.email });
        strict_1.default.equal(asked.status, 201);
        strict_1.default.deepEqual(asked.body, { sent: true, expiresInMinutes: 30 });
        for (let tries = 0; tries < 50 && mails.length === baseline; tries += 1) {
            await wait(100);
        }
        strict_1.default.equal(mails.length, baseline + 1);
        strict_1.default.equal(mails[baseline].to, client.email);
        const match = decodeMail(mails[baseline].body).match(/https:\/\/portal\.example\.test\/reset-password\?token=([0-9a-f]+)/);
        strict_1.default.ok(match, 'reset link is in the email');
        const token = match[1];
        strict_1.default.equal(token.length, 64);
        const checked = await (0, supertest_1.default)(app.getHttpServer()).get(`/api/auth/reset-password/${token}`);
        strict_1.default.equal(checked.status, 200);
        const checkedBody = record(checked.body, 'checked');
        strict_1.default.equal(checkedBody.valid, true);
        strict_1.default.equal(checkedBody.mfaRequired, false);
        strict_1.default.equal(String(checkedBody.email).includes(client.email), false);
        await (0, supertest_1.default)(app.getHttpServer())
            .get('/api/auth/reset-password/not-a-token')
            .expect(400);
        const weak = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/reset-password')
            .send({ token, password: 'short', confirm: 'short' });
        strict_1.default.equal(weak.status, 400);
        const mismatch = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/reset-password')
            .send({ token, password: 'Changed-42', confirm: 'Changed-43' });
        strict_1.default.equal(mismatch.status, 400);
        const signedIn = supertest_1.default.agent(app.getHttpServer());
        await signedIn
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const done = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/reset-password')
            .send({ token, password: 'Changed-42', confirm: 'Changed-42' });
        strict_1.default.equal(done.status, 201);
        strict_1.default.deepEqual(done.body, { status: 'Updated' });
        await signedIn.get('/api/bootstrap').expect(401);
        const reused = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/reset-password')
            .send({ token, password: 'Changed-99', confirm: 'Changed-99' });
        strict_1.default.equal(reused.status, 410);
        await (0, supertest_1.default)(app.getHttpServer())
            .get(`/api/auth/reset-password/${token}`)
            .expect(410);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(401);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: 'Changed-42' })
            .expect(201);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/forgot-password')
            .send({ email: client.email })
            .expect(201);
        for (let tries = 0; tries < 50 && mails.length < baseline + 2; tries += 1) {
            await wait(100);
        }
        const second = decodeMail(mails[baseline + 1].body).match(/token=([0-9a-f]{64})/)?.[1];
        strict_1.default.ok(second);
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        const stored = await connection
            .collection('password_resets')
            .find({ accountId: client.accountId })
            .toArray();
        strict_1.default.equal(stored.some((row) => row.tokenHash === second), false, 'raw token is not stored');
        await connection
            .collection('password_resets')
            .updateMany({ accountId: client.accountId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
        const expired = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/reset-password')
            .send({ token: second, password: 'Changed-77', confirm: 'Changed-77' });
        strict_1.default.equal(expired.status, 410);
        strict_1.default.match(text(record(expired.body, 'expired'), 'message'), /expired/);
    });
    (0, node_test_1.it)('refuses to pretend a reset email was sent when mail is not configured', async () => {
        const host = process.env.MAIL_HOST;
        delete process.env.MAIL_HOST;
        try {
            const refused = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/auth/forgot-password')
                .send({ email: ADMIN_EMAIL });
            strict_1.default.equal(refused.status, 503);
            strict_1.default.match(text(record(refused.body, 'refusal'), 'message'), /No reset link was sent/);
        }
        finally {
            process.env.MAIL_HOST = host;
        }
        const before = mails.length;
        process.env.MAIL_PORT = '1';
        try {
            const failed = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/auth/forgot-password')
                .send({ email: ADMIN_EMAIL });
            strict_1.default.equal(failed.status, 502);
        }
        finally {
            const address = smtp.server.address();
            process.env.MAIL_PORT = String(typeof address === 'object' && address ? address.port : 0);
        }
        strict_1.default.equal(mails.length, before);
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        const adminAccount = await connection
            .collection('accounts')
            .findOne({ email: ADMIN_EMAIL });
        const leftover = await connection
            .collection('password_resets')
            .countDocuments({ accountId: adminAccount?.accountId, usedAt: null });
        strict_1.default.equal(leftover, 0, 'a failed send leaves no live token');
    });
    (0, node_test_1.it)('enrols an authenticator and asks for its code at sign-in', async () => {
        const client = await openClient('Mfa Person');
        const agent = supertest_1.default.agent(app.getHttpServer());
        await agent
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const status = record((await agent.get('/api/auth/mfa').expect(200)).body, 'status');
        strict_1.default.equal(status.enrolled, false);
        strict_1.default.equal(status.available, true);
        await agent
            .post('/api/auth/mfa/verify')
            .send({ code: '123456' })
            .expect(400);
        const enrol = record((await agent.post('/api/auth/mfa/enroll').expect(201)).body, 'enrol');
        const secret = text(enrol, 'secret');
        strict_1.default.match(text(enrol, 'otpauth'), /^otpauth:\/\/totp\//);
        strict_1.default.equal(enrol.enrolled, false);
        const plain = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword });
        strict_1.default.equal(plain.status, 201);
        strict_1.default.equal(record(plain.body, 'plain').signedIn, true);
        const wrong = await agent
            .post('/api/auth/mfa/verify')
            .send({ code: (0, totp_1.totp)(secret, (0, totp_1.totpStep)() + 5) });
        strict_1.default.equal(wrong.status, 401);
        const shape = await agent.post('/api/auth/mfa/verify').send({ code: '12' });
        strict_1.default.equal(shape.status, 422);
        const enrolledCode = (0, totp_1.totp)(secret);
        const confirmed = record((await agent
            .post('/api/auth/mfa/verify')
            .send({ code: enrolledCode })
            .expect(201)).body, 'confirmed');
        strict_1.default.equal(confirmed.enrolled, true);
        const after = record((await agent.get('/api/auth/mfa').expect(200)).body, 'after');
        strict_1.default.equal(after.enrolled, true);
        const bootstrap = record((await agent.get('/api/bootstrap').expect(200)).body, 'bootstrap');
        strict_1.default.equal(record(record(bootstrap.session, 's').mfa, 'mfa').enrolled, true);
        const challenged = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword });
        strict_1.default.equal(challenged.status, 201);
        strict_1.default.equal(record(challenged.body, 'challenged').signedIn, false);
        strict_1.default.equal(record(challenged.body, 'challenged').mfaRequired, true);
        const challenge = text(record(challenged.body, 'challenge'), 'challenge');
        strict_1.default.equal(challenged.headers['set-cookie'], undefined, 'no session cookie before the code');
        const second = supertest_1.default.agent(app.getHttpServer());
        const refused = await second
            .post('/api/auth/login/mfa')
            .send({ challenge, code: (0, totp_1.totp)(secret, (0, totp_1.totpStep)() + 7) });
        strict_1.default.equal(refused.status, 401);
        await second.get('/api/bootstrap').expect(401);
        const spent = await second
            .post('/api/auth/login/mfa')
            .send({ challenge, code: enrolledCode });
        strict_1.default.equal(spent.status, 401);
        strict_1.default.equal(text(record(spent.body, 'spent'), 'message'), 'That code is not correct.');
        await rewindStep(client.accountId);
        const code = (0, totp_1.totp)(secret);
        const signed = await second
            .post('/api/auth/login/mfa')
            .send({ challenge, code });
        strict_1.default.equal(signed.status, 201);
        strict_1.default.deepEqual(signed.body, { signedIn: true, role: 'CLIENT' });
        await second.get('/api/bootstrap').expect(200);
        const replay = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login/mfa')
            .send({ challenge, code });
        strict_1.default.equal(replay.status, 401);
        const again = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword });
        const replayed = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login/mfa')
            .send({
            challenge: text(record(again.body, 'again'), 'challenge'),
            code,
        });
        strict_1.default.equal(replayed.status, 401);
        const expiredChallenge = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login/mfa')
            .send({ challenge: 'f'.repeat(64), code });
        strict_1.default.equal(expiredChallenge.status, 401);
        const other = await openClient('No Mfa Person');
        const otherAgent = supertest_1.default.agent(app.getHttpServer());
        await otherAgent
            .post('/api/auth/login')
            .send({ email: other.email, password: other.signInPassword })
            .expect(201);
        await otherAgent
            .post('/api/auth/mfa/disable')
            .send({ password: other.signInPassword, code: '123456' })
            .expect(400);
        const badPassword = await second
            .post('/api/auth/mfa/disable')
            .send({ password: 'Wrong-pass1', code: (0, totp_1.totp)(secret) });
        strict_1.default.equal(badPassword.status, 401);
        await rewindStep(client.accountId);
        const off = await second
            .post('/api/auth/mfa/disable')
            .send({ password: client.signInPassword, code: (0, totp_1.totp)(secret) });
        strict_1.default.equal(off.status, 201);
        strict_1.default.equal(record(off.body, 'off').enrolled, false);
        const back = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword });
        strict_1.default.equal(record(back.body, 'back').signedIn, true);
        await second.post('/api/auth/mfa/enroll').expect(201);
        await second.post(`/api/clients/${client.accountId}/mfa/reset`).expect(403);
        const reset = await admin.post(`/api/clients/${client.accountId}/mfa/reset`);
        strict_1.default.equal(reset.status, 201);
        await admin.post('/api/clients/missing/mfa/reset').expect(404);
    });
    (0, node_test_1.it)('stores KYC files and keeps an approval or rejection across requests', async () => {
        const client = await openClient('Kyc Person');
        const agent = supertest_1.default.agent(app.getHttpServer());
        await agent
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const empty = record((await agent.get('/api/kyc').expect(200)).body, 'kyc');
        strict_1.default.equal(empty.status, 'NOT_SUBMITTED');
        strict_1.default.equal(empty.documentCount, 0);
        const noFile = await agent
            .post('/api/kyc/documents')
            .field('kind', 'PASSPORT');
        strict_1.default.equal(noFile.status, 422);
        const badKind = await agent
            .post('/api/kyc/documents')
            .field('kind', 'SELFIE')
            .attach('file', PNG, 'passport.png');
        strict_1.default.equal(badKind.status, 422);
        const badType = await agent
            .post('/api/kyc/documents')
            .field('kind', 'PASSPORT')
            .attach('file', Buffer.from('MZ not really a pdf'), 'passport.pdf');
        strict_1.default.equal(badType.status, 422);
        strict_1.default.match(text(record(badType.body, 'type'), 'message'), /PDF, JPEG, or PNG/);
        const tooBig = await agent
            .post('/api/kyc/documents')
            .field('kind', 'PASSPORT')
            .attach('file', Buffer.concat([PNG, Buffer.alloc(1024 * 1024 + 10)]), 'big.png');
        strict_1.default.ok([413, 422].includes(tooBig.status), `status ${tooBig.status}`);
        strict_1.default.equal((0, node_fs_1.readdirSync)(kycDir).length, 0, 'refused files are not stored');
        const uploaded = record((await agent
            .post('/api/kyc/documents')
            .field('kind', 'PASSPORT')
            .attach('file', PNG, '../evil/passport.png')
            .expect(201)).body, 'upload');
        strict_1.default.equal(uploaded.status, 'Submitted');
        const doc = record(uploaded.document, 'document');
        strict_1.default.equal(text(doc, 'mimeType'), 'image/png');
        strict_1.default.equal(text(doc, 'fileName'), 'passport.png');
        strict_1.default.equal(text(doc, 'status'), 'PENDING');
        await agent
            .post('/api/kyc/documents')
            .field('kind', 'PROOF_OF_ADDRESS')
            .attach('file', PDF_BYTES, 'bill.pdf')
            .expect(201);
        const files = (0, node_fs_1.readdirSync)(kycDir);
        strict_1.default.equal(files.length, 2);
        strict_1.default.ok(files.every((name) => /^kyc-[0-9a-f]{16}\.(png|pdf)$/.test(name)));
        strict_1.default.deepEqual((0, node_fs_1.readFileSync)((0, node_path_1.join)(kycDir, files.find((f) => f.endsWith('.png')) ?? '')), PNG);
        const pending = record((await agent.get('/api/kyc').expect(200)).body, 'kyc');
        strict_1.default.equal(pending.status, 'PENDING');
        strict_1.default.equal(pending.documentCount, 2);
        strict_1.default.equal(pending.pendingCount, 2);
        const bootstrap = record((await agent.get('/api/bootstrap').expect(200)).body, 'b');
        strict_1.default.equal(record(bootstrap.kyc, 'kyc').status, 'PENDING');
        const download = await agent
            .get(`/api/kyc/documents/${text(doc, 'documentId')}/file`)
            .buffer(true)
            .parse(binary);
        strict_1.default.equal(download.status, 200);
        strict_1.default.equal(download.headers['content-type'], 'image/png');
        strict_1.default.match(download.headers['content-disposition'], /passport\.png/);
        strict_1.default.deepEqual(download.body, PNG);
        const stranger = await openClient('Kyc Stranger');
        const strangerAgent = supertest_1.default.agent(app.getHttpServer());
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
        const adminView = record((await admin.get(`/api/clients/${client.accountId}/kyc`).expect(200))
            .body, 'admin kyc');
        strict_1.default.equal(adminView.status, 'PENDING');
        const detail = record((await admin.get(`/api/clients/${client.accountId}`).expect(200)).body, 'detail');
        strict_1.default.equal(record(detail.kyc, 'kyc').status, 'PENDING');
        strict_1.default.ok(Array.isArray(detail.submissions) && detail.submissions.length === 2);
        const noReason = await admin
            .post(`/api/clients/${client.accountId}/kyc/decision`)
            .send({ decision: 'REJECTED' });
        strict_1.default.equal(noReason.status, 422);
        const badDecision = await admin
            .post(`/api/clients/${client.accountId}/kyc/decision`)
            .send({ decision: 'MAYBE' });
        strict_1.default.equal(badDecision.status, 422);
        await admin
            .post(`/api/clients/${stranger.accountId}/kyc/decision`)
            .send({ decision: 'APPROVED' })
            .expect(422);
        const rejected = record((await admin
            .post(`/api/clients/${client.accountId}/kyc/decision`)
            .send({
            decision: 'REJECTED',
            reason: 'The passport scan is blurred.',
        })
            .expect(201)).body, 'rejected');
        strict_1.default.equal(rejected.status, 'Rejected');
        const afterReject = record((await agent.get('/api/kyc').expect(200)).body, 'kyc');
        strict_1.default.equal(afterReject.status, 'REJECTED');
        strict_1.default.equal(afterReject.reason, 'The passport scan is blurred.');
        strict_1.default.equal(afterReject.pendingCount, 0);
        const notes = record((await agent.get('/api/notifications').expect(200)).body, 'notes');
        strict_1.default.ok(notes.items.some((item) => String(item.body).includes('blurred')));
        const sameAgain = await admin
            .post(`/api/clients/${client.accountId}/kyc/decision`)
            .send({ decision: 'REJECTED', reason: 'Again' });
        strict_1.default.equal(sameAgain.status, 422);
        await agent
            .post('/api/kyc/documents')
            .field('kind', 'PASSPORT')
            .attach('file', PNG, 'passport-2.png')
            .expect(201);
        const resubmitted = record((await agent.get('/api/kyc').expect(200)).body, 'kyc');
        strict_1.default.equal(resubmitted.status, 'PENDING');
        strict_1.default.equal(resubmitted.pendingCount, 1);
        await admin
            .post(`/api/clients/${client.accountId}/kyc/decision`)
            .send({ decision: 'APPROVED' })
            .expect(201);
        const approved = record((await agent.get('/api/kyc').expect(200)).body, 'kyc');
        strict_1.default.equal(approved.status, 'APPROVED');
        const requirements = approved.requirements;
        strict_1.default.equal(requirements.find((r) => r.key === 'identity')?.status, 'APPROVED');
        strict_1.default.equal(requirements.find((r) => r.key === 'address')?.status, 'REJECTED');
        const persisted = record((await admin.get(`/api/clients/${client.accountId}/kyc`).expect(200))
            .body, 'kyc');
        strict_1.default.equal(persisted.status, 'APPROVED');
        strict_1.default.ok(persisted.decidedAt);
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        const raw = await connection
            .collection('accounts')
            .findOne({ accountId: client.accountId });
        strict_1.default.equal(raw?.kycStatus, 'APPROVED');
        strict_1.default.equal(raw?.kycDecidedBy, text(record((await admin.get('/api/account')).body, 'me'), 'accountId'));
    });
    (0, node_test_1.it)('downloads a real PDF statement for the owner and for an administrator', async () => {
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
        const agent = supertest_1.default.agent(app.getHttpServer());
        await agent
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const latest = await agent
            .get('/api/statements/latest')
            .buffer(true)
            .parse(binary);
        strict_1.default.equal(latest.status, 200);
        strict_1.default.equal(latest.headers['content-type'], 'application/pdf');
        strict_1.default.match(latest.headers['content-disposition'], /attachment; filename="statement-\d{4}-\d{4}-\d{2}-\d{2}\.pdf"/);
        const bytes = latest.body;
        strict_1.default.ok(Buffer.isBuffer(bytes) && bytes.length > 500);
        strict_1.default.equal(Number(latest.headers['content-length']), bytes.length);
        const report = (0, pdf_1.inspectPdf)(bytes);
        strict_1.default.equal(report.header, '%PDF-1.4');
        strict_1.default.equal(report.xrefValid, true);
        strict_1.default.equal(report.offsetsValid, true);
        strict_1.default.equal(report.trailerHasRoot, true);
        strict_1.default.equal(report.endsWithEof, true);
        const content = bytes.toString('latin1');
        strict_1.default.ok(content.includes('(Statement Person)'), 'holder name is in the PDF');
        strict_1.default.ok(content.includes('120.50'), 'deposit amount is in the PDF');
        strict_1.default.ok(content.includes('DEP-1001'), 'deposit reference is in the PDF');
        strict_1.default.ok(!content.includes('passwordHash'));
        const opening = await agent
            .get('/api/documents/account-opening/pdf')
            .buffer(true)
            .parse(binary);
        strict_1.default.equal(opening.status, 200);
        strict_1.default.match(opening.headers['content-disposition'], /account-opening-/);
        strict_1.default.equal((0, pdf_1.inspectPdf)(opening.body).xrefValid, true);
        strict_1.default.ok(opening.body
            .toString('latin1')
            .includes('(Account opening confirmation)'));
        await agent.get('/api/documents/missing-doc/pdf').expect(404);
        const adminCopy = await admin
            .get(`/api/clients/${client.accountId}/documents/statement/pdf`)
            .buffer(true)
            .parse(binary);
        strict_1.default.equal(adminCopy.status, 200);
        strict_1.default.equal(adminCopy.headers['content-type'], 'application/pdf');
        const listed = await admin
            .get(`/api/clients/${client.accountId}/documents`)
            .expect(200);
        strict_1.default.ok(Array.isArray(listed.body) && listed.body.length === 1);
        await agent
            .get(`/api/clients/${client.accountId}/documents/statement/pdf`)
            .expect(403);
        await admin
            .get('/api/clients/00000000/documents/statement/pdf')
            .expect(404);
        await (0, supertest_1.default)(app.getHttpServer())
            .get('/api/statements/latest')
            .expect(401);
    });
    (0, node_test_1.it)('rejects client funding writes and lets an administrator move cash', async () => {
        const client = await openClient('Funding Person');
        const other = await openClient('Funding Other');
        const agent = supertest_1.default.agent(app.getHttpServer());
        await agent
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const otherAgent = supertest_1.default.agent(app.getHttpServer());
        await otherAgent
            .post('/api/auth/login')
            .send({ email: other.email, password: other.signInPassword })
            .expect(201);
        const refused = await agent
            .post('/api/funding/requests')
            .send({ type: 'DEPOSIT', amount: 12 });
        strict_1.default.equal(refused.status, 403);
        strict_1.default.match(text(record(refused.body, 'refused'), 'message'), /administrator/i);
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
        strict_1.default.equal(blocked.status, 422);
        strict_1.default.equal(record(blocked.body, 'blocked').code, 'KYC_REQUIRED');
        const untouched = record((await agent.get('/api/account').expect(200)).body, 'untouched');
        strict_1.default.equal(amountOf(record(untouched.summary, 's'), 'availableCash'), 0);
        await approveKyc(client.accountId);
        await approveKyc(other.accountId);
        const pending = record((await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 100,
            status: 'PENDING',
        })
            .expect(201)).body, 'pending');
        const depositRef = text(pending, 'reference');
        strict_1.default.match(depositRef, /^DEP-\d+$/);
        const waiting = record((await agent.get('/api/account').expect(200)).body, 'waiting');
        strict_1.default.equal(amountOf(record(waiting.summary, 's'), 'availableCash'), 0);
        const mine = await agent.get('/api/funding/requests').expect(200);
        strict_1.default.ok(Array.isArray(mine.body) && mine.body.length === 1);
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
        strict_1.default.equal(ambiguous.status, 409);
        const approved = record((await admin
            .patch(`/api/transactions/${depositRef}`)
            .send({ status: 'COMPLETED', clientId: client.accountId })
            .expect(200)).body, 'approved');
        strict_1.default.equal(approved.status, 'COMPLETED');
        const funded = record((await agent.get('/api/account').expect(200)).body, 'funded');
        strict_1.default.equal(amountOf(record(funded.summary, 's'), 'availableCash'), 100);
        const otherAccount = record((await otherAgent.get('/api/account').expect(200)).body, 'other');
        strict_1.default.equal(amountOf(record(otherAccount.summary, 's'), 'availableCash'), 0);
        await admin
            .patch(`/api/transactions/${depositRef}`)
            .send({ status: 'COMPLETED', clientId: client.accountId })
            .expect(200);
        const stillFunded = record((await agent.get('/api/account').expect(200)).body, 'still');
        strict_1.default.equal(amountOf(record(stillFunded.summary, 's'), 'availableCash'), 100);
        const illegal = await admin
            .patch(`/api/transactions/${depositRef}`)
            .send({ status: 'PENDING', clientId: client.accountId });
        strict_1.default.equal(illegal.status, 422);
        const allocation = record((await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'INVESTMENT_PURCHASE',
            amount: 60,
            investmentId: 'trading',
            status: 'COMPLETED',
        })
            .expect(201)).body, 'allocation');
        const after = record((await agent.get('/api/portfolio').expect(200)).body, 'portfolio');
        const trading = after.investments.find((item) => item.key === 'trading');
        strict_1.default.equal(trading?.currentValue, 60);
        strict_1.default.equal(amountOf(record(after.summary, 's'), 'availableCash'), 40);
        strict_1.default.equal(amountOf(record(after.summary, 's'), 'currentBalance'), 100);
        const withdrawal = record((await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'WITHDRAWAL',
            amount: 30,
            status: 'PENDING',
        })
            .expect(201)).body, 'withdrawal');
        await admin
            .patch(`/api/transactions/${text(withdrawal, 'reference')}`)
            .send({ status: 'CANCELLED', clientId: client.accountId })
            .expect(200);
        const unchanged = record((await agent.get('/api/account').expect(200)).body, 'unchanged');
        strict_1.default.equal(amountOf(record(unchanged.summary, 's'), 'availableCash'), 40);
        const closed = await admin
            .patch(`/api/transactions/${text(withdrawal, 'reference')}`)
            .send({ status: 'COMPLETED', clientId: client.accountId });
        strict_1.default.equal(closed.status, 422);
        const second = record((await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'WITHDRAWAL',
            amount: 40,
            status: 'PENDING',
        })
            .expect(201)).body, 'second withdrawal');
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
        strict_1.default.equal(unaffordable.status, 422);
        strict_1.default.match(text(record(unaffordable.body, 'u'), 'message'), /enough available cash/);
        const broke = record((await agent.get('/api/portfolio').expect(200)).body, 'broke');
        strict_1.default.equal(amountOf(record(broke.summary, 's'), 'availableCash'), 0);
        strict_1.default.equal(amountOf(record(broke.summary, 's'), 'currentBalance'), 100);
        await agent.get('/api/portfolio').expect(200);
        await agent.get('/api/transactions').expect(200);
        await agent.get('/api/documents').expect(200);
        await agent.get('/api/kyc').expect(200);
        await agent.get('/api/investments').expect(200);
        const audits = record((await admin
            .get(`/api/audit-logs?clientId=${text(allocation, 'reference')}`)
            .expect(200)).body, 'audits');
        strict_1.default.ok(audits.items.length >= 1);
    });
    (0, node_test_1.it)('blocks assignments until KYC is approved and cash is available', async () => {
        const client = await openClient('Rules Person');
        const stranger = await openClient('Rules Stranger');
        const agent = supertest_1.default.agent(app.getHttpServer());
        await agent
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const other = supertest_1.default.agent(app.getHttpServer());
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
        strict_1.default.equal(fresh.status, 422);
        strict_1.default.match(text(record(fresh.body, 'fresh'), 'message'), /NOT_SUBMITTED/);
        const noAsset = await admin.post('/api/investments').send({
            clientId: client.accountId,
            name: 'Blocked note',
            type: 'Note',
            amount: 10,
        });
        strict_1.default.equal(noAsset.status, 422);
        strict_1.default.equal(record(noAsset.body, 'asset').code, 'KYC_REQUIRED');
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
        strict_1.default.equal(pending.status, 422);
        strict_1.default.match(text(record(pending.body, 'pending'), 'message'), /PENDING/);
        const alerts = record((await admin.get('/api/notifications').expect(200)).body, 'alerts');
        const alertItems = alerts.items;
        strict_1.default.ok(alertItems.some((item) => item.title === 'Identity documents submitted'));
        strict_1.default.ok(alertItems.some((item) => item.title === 'Assignment blocked'));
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
        strict_1.default.equal(rejected.status, 422);
        strict_1.default.match(text(record(rejected.body, 'rejected'), 'message'), /REJECTED/);
        await agent
            .post('/api/kyc/documents')
            .field('kind', 'PASSPORT')
            .attach('file', PNG, 'passport.png')
            .expect(201);
        await admin
            .post(`/api/clients/${client.accountId}/kyc/decision`)
            .send({ decision: 'APPROVED' })
            .expect(201);
        const draft = record((await admin
            .post('/api/transactions')
            .send({
            clientId: client.accountId,
            type: 'DEPOSIT',
            amount: 15,
            status: 'DRAFT',
        })
            .expect(201)).body, 'draft');
        strict_1.default.equal(draft.status, 'DRAFT');
        const beforeDraft = record((await agent.get('/api/account').expect(200)).body, 'before draft');
        strict_1.default.equal(amountOf(record(beforeDraft.summary, 's'), 'availableCash'), 0);
        const zero = await admin.post('/api/investments').send({
            clientId: client.accountId,
            name: 'Unfunded note',
            type: 'Note',
            amount: 10,
        });
        strict_1.default.equal(zero.status, 422);
        strict_1.default.equal(record(zero.body, 'zero').code, 'INSUFFICIENT_CASH');
        const bond = record((await admin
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
            .expect(201)).body, 'bond');
        const stock = record((await admin
            .post('/api/stocks')
            .send({
            symbol: `R${client.accountId.slice(-4)}`,
            companyName: 'Rules Co',
            currentPrice: 10,
            availableQuantity: 5,
        })
            .expect(201)).body, 'stock');
        const bondDenied = await admin.post('/api/transactions').send({
            clientId: client.accountId,
            type: 'BOND_PURCHASE',
            amount: 40,
            units: 4,
            bondId: text(bond, 'bondId'),
            status: 'COMPLETED',
        });
        strict_1.default.equal(bondDenied.status, 422);
        strict_1.default.equal(record(bondDenied.body, 'bond cash').code, 'INSUFFICIENT_CASH');
        const stockDenied = await admin.post('/api/transactions').send({
            clientId: client.accountId,
            type: 'INVESTMENT_PURCHASE',
            amount: 20,
            units: 2,
            stockId: text(stock, 'stockId'),
            status: 'COMPLETED',
        });
        strict_1.default.equal(stockDenied.status, 422);
        strict_1.default.equal(record(stockDenied.body, 'stock cash').code, 'INSUFFICIENT_CASH');
        const reversedDraft = await admin
            .patch(`/api/transactions/${text(draft, 'reference')}`)
            .send({ status: 'REVERSED', clientId: client.accountId });
        strict_1.default.equal(reversedDraft.status, 422);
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
        const created = record((await admin
            .post('/api/investments')
            .send({
            clientId: client.accountId,
            name: 'Private note',
            type: 'Note',
            amount: 50,
        })
            .expect(201)).body, 'investment');
        strict_1.default.equal(amountOf(created, 'amount'), 50);
        const bondBuy = await admin.post('/api/transactions').send({
            clientId: client.accountId,
            type: 'BOND_PURCHASE',
            amount: 40,
            units: 4,
            bondId: text(bond, 'bondId'),
            status: 'COMPLETED',
        });
        strict_1.default.equal(bondBuy.status, 201);
        const stockBuy = await admin.post('/api/transactions').send({
            clientId: client.accountId,
            type: 'INVESTMENT_PURCHASE',
            amount: 20,
            units: 2,
            stockId: text(stock, 'stockId'),
            status: 'COMPLETED',
        });
        strict_1.default.equal(stockBuy.status, 201);
        await assertReconciled(client.accountId);
        const held = record((await admin.get(`/api/clients/${client.accountId}`).expect(200)).body, 'held');
        strict_1.default.equal(amountOf(record(held.client, 'c'), 'availableCash'), 105);
        strict_1.default.equal(amountOf(record(held.bonds[0], 'bond'), 'amount'), 40);
        strict_1.default.equal(amountOf(record(held.stocks[0], 'stock'), 'units'), 2);
        const note = held.investments.find((item) => item.investmentId === text(created, 'investmentId'));
        strict_1.default.equal(note?.currentValue, 50);
        const ledger = record((await admin
            .get(`/api/transactions?clientId=${client.accountId}&limit=20`)
            .expect(200)).body, 'ledger');
        const purchase = ledger.items.find((item) => item.type === 'INVESTMENT_PURCHASE' &&
            item.relatedInvestmentId === text(created, 'key'));
        strict_1.default.ok(purchase);
        const historyBefore = ledger.items.length;
        await admin
            .patch(`/api/transactions/${text(purchase, 'reference')}`)
            .send({ status: 'REVERSED', clientId: client.accountId })
            .expect(200);
        const restored = record((await admin.get(`/api/clients/${client.accountId}`).expect(200)).body, 'restored');
        strict_1.default.equal(amountOf(record(restored.client, 'c'), 'availableCash'), 155);
        const restoredNote = restored.investments.find((item) => item.investmentId === text(created, 'investmentId'));
        strict_1.default.equal(restoredNote?.currentValue, 0);
        const afterReverse = record((await admin
            .get(`/api/transactions?clientId=${client.accountId}&limit=20`)
            .expect(200)).body, 'after reverse');
        strict_1.default.ok(afterReverse.items.length >= historyBefore);
        const reversedRow = afterReverse.items.find((item) => item.reference === text(purchase, 'reference'));
        strict_1.default.equal(reversedRow?.status, 'REVERSED');
        await assertReconciled(client.accountId);
        const ownDoc = record((await agent
            .post('/api/kyc/documents')
            .field('kind', 'PROOF_OF_ADDRESS')
            .attach('file', PDF_BYTES, 'bill.pdf')
            .expect(201)).body, 'upload');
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
        strict_1.default.equal(suspended.status, 422);
        strict_1.default.equal(record(suspended.body, 'suspended').code, 'ACCOUNT_NOT_ACTIVE');
        const frozen = record((await admin.get(`/api/clients/${client.accountId}`).expect(200)).body, 'frozen');
        strict_1.default.equal(amountOf(record(frozen.client, 'c'), 'availableCash'), 155);
        const current = supertest_1.default.agent(app.getHttpServer());
        const extra = supertest_1.default.agent(app.getHttpServer());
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
        const signedOut = record((await current.post('/api/auth/sessions/revoke-others').expect(201)).body, 'sessions');
        strict_1.default.ok(amountOf(signedOut, 'revoked') >= 1);
        await extra.get('/api/bootstrap').expect(401);
        await current.get('/api/bootstrap').expect(200);
        await current
            .post('/api/security/password')
            .send({ password: 'Changed-42', confirm: 'Changed-42' })
            .expect(201);
        await extra.get('/api/bootstrap').expect(401);
        await current.get('/api/bootstrap').expect(200);
        const passwordAudits = record((await admin
            .get(`/api/audit-logs?clientId=${stranger.accountId}&limit=20`)
            .expect(200)).body, 'password audits');
        strict_1.default.ok(passwordAudits.items.some((item) => item.action === 'PASSWORD_CHANGED'));
        const enrolled = record((await current.post('/api/auth/mfa/enroll').expect(201)).body, 'enrol');
        await current
            .post('/api/auth/mfa/verify')
            .send({ code: (0, totp_1.totp)(text(enrolled, 'secret')) })
            .expect(201);
        const mfa = record((await current.get('/api/auth/mfa').expect(200)).body, 'mfa');
        strict_1.default.equal(mfa.enrolled, true);
        strict_1.default.equal(mfa.available, true);
    });
    (0, node_test_1.it)('keeps the login email until the verification token is confirmed', async () => {
        const client = await openClient('Email Person');
        const agent = supertest_1.default.agent(app.getHttpServer());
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
            strict_1.default.equal(refused.status, 503);
            strict_1.default.match(text(record(refused.body, 'mail'), 'message'), /login email was not changed/);
        }
        finally {
            process.env.MAIL_HOST = host;
        }
        const unchanged = record((await agent.get('/api/account').expect(200)).body, 'unchanged email');
        strict_1.default.equal(text(unchanged, 'email'), client.email);
        strict_1.default.equal(text(unchanged, 'pendingEmail'), '');
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const start = mails.length;
        const asked = await agent
            .patch('/api/account')
            .send({ email: 'new.address@example.test', firstName: 'Email' });
        strict_1.default.equal(asked.status, 200);
        const askedBody = record(asked.body, 'asked');
        strict_1.default.equal(askedBody.emailStatus, 'verification-sent');
        const profile = record(askedBody.account, 'profile');
        strict_1.default.equal(text(profile, 'email'), client.email);
        strict_1.default.equal(text(profile, 'pendingEmail'), 'new.address@example.test');
        strict_1.default.equal(text(profile, 'firstName'), 'Email');
        for (let tries = 0; tries < 50 && mails.length <= start; tries += 1) {
            await wait(100);
        }
        const sent = mails[mails.length - 1];
        strict_1.default.equal(sent.to, 'new.address@example.test');
        const token = decodeMail(sent.body).match(/verify-email\?token=([0-9a-f]{64})/)?.[1];
        strict_1.default.ok(token);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({
            email: 'new.address@example.test',
            password: client.signInPassword,
        })
            .expect(401);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(201);
        const confirmed = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/email/confirm')
            .send({ token });
        strict_1.default.equal(confirmed.status, 201);
        strict_1.default.equal(text(record(confirmed.body, 'confirmed'), 'email'), 'new.address@example.test');
        const reused = await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/email/confirm')
            .send({ token });
        strict_1.default.equal(reused.status, 410);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email: client.email, password: client.signInPassword })
            .expect(401);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({
            email: 'new.address@example.test',
            password: client.signInPassword,
        })
            .expect(201);
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        const stored = await connection
            .collection('email_changes')
            .find({ accountId: client.accountId })
            .toArray();
        strict_1.default.equal(stored.some((row) => row.tokenHash === token), false, 'raw token is not stored');
    });
    (0, node_test_1.it)('emails a generated temporary password when a client account is opened', async () => {
        const start = mails.length;
        const email = 'welcome.person@example.test';
        const created = record((await admin
            .post('/api/clients')
            .send({
            name: 'Welcome Person',
            email,
            password: CLIENT_PASSWORD,
        })
            .expect(201)).body, 'created');
        strict_1.default.equal(created.password, undefined);
        strict_1.default.equal(created.passwordHash, undefined);
        strict_1.default.equal(JSON.stringify(created).includes(CLIENT_PASSWORD), false);
        for (let tries = 0; tries < 50 && !mails.slice(start).some((item) => item.to === email); tries += 1) {
            await wait(50);
        }
        const mail = mails.slice(start).find((item) => item.to === email);
        strict_1.default.ok(mail);
        const decoded = decodeMail(mail.body);
        const password = decoded.match(/Temporary password:\s*([A-Za-z0-9]+)/)?.[1];
        strict_1.default.ok(password);
        strict_1.default.notEqual(password, CLIENT_PASSWORD);
        strict_1.default.equal(decoded.includes(email), true);
        strict_1.default.equal(decoded.includes('Click to login'), true);
        strict_1.default.equal(decoded.includes('cid:welcome-header'), true);
        strict_1.default.equal(decoded.includes('<svg'), false);
        strict_1.default.equal(mail.body.includes('image/png'), true);
        strict_1.default.equal(decoded.includes('https://portal.example.test'), true);
        strict_1.default.equal(decoded.includes('FCA Registration Number 124704'), true);
        strict_1.default.equal(decoded.includes(['lordfarquhart', 'proton.me'].join('@')), false);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email, password: CLIENT_PASSWORD })
            .expect(401);
        await (0, supertest_1.default)(app.getHttpServer())
            .post('/api/auth/login')
            .send({ email, password })
            .expect(201);
        const agent = supertest_1.default.agent(app.getHttpServer());
        await agent.post('/api/auth/login').send({ email, password }).expect(201);
        const beforeEdit = mails.length;
        await agent
            .patch('/api/account')
            .send({ firstName: 'Welcomed' })
            .expect(200);
        await wait(200);
        strict_1.default.equal(mails.length, beforeEdit);
        const host = process.env.MAIL_HOST;
        delete process.env.MAIL_HOST;
        try {
            const refused = await admin.post('/api/clients').send({
                name: 'No Mail Person',
                email: 'no.mail@example.test',
                password: CLIENT_PASSWORD,
            });
            strict_1.default.equal(refused.status, 503);
            strict_1.default.match(text(record(refused.body, 'refused'), 'message'), /No account was created/);
        }
        finally {
            process.env.MAIL_HOST = host;
        }
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        const missing = await connection
            .collection('accounts')
            .findOne({ email: 'no.mail@example.test' });
        strict_1.default.equal(missing, null);
        const port = process.env.MAIL_PORT;
        process.env.MAIL_PORT = '1';
        try {
            const failed = await admin.post('/api/clients').send({
                name: 'Mail Down Person',
                email: 'mail.down@example.test',
                password: CLIENT_PASSWORD,
            });
            strict_1.default.equal(failed.status, 502);
            strict_1.default.match(text(record(failed.body, 'failed'), 'message'), /No account was opened/);
        }
        finally {
            process.env.MAIL_PORT = port;
        }
        const removed = await connection
            .collection('accounts')
            .findOne({ email: 'mail.down@example.test' });
        strict_1.default.equal(removed, null);
    });
    async function approveKyc(accountId) {
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        await connection
            .collection('accounts')
            .updateOne({ accountId }, { $set: { kycStatus: 'APPROVED' } });
    }
    async function assertReconciled(accountId) {
        const body = record((await admin.get(`/api/clients/${accountId}`).expect(200)).body, 'reconcile');
        const client = record(body.client, 'client');
        const cash = amountOf(client, 'availableCash');
        const investments = body.investments;
        const invested = investments.reduce((sum, row) => sum + amountOf(row, 'currentValue'), 0);
        const summary = record(client.summary, 'summary');
        strict_1.default.equal(amountOf(summary, 'availableCash'), cash);
        strict_1.default.equal(amountOf(summary, 'activelyInvested'), Math.round(invested * 100) / 100);
        strict_1.default.equal(amountOf(summary, 'currentBalance'), Math.round((cash + invested) * 100) / 100);
    }
    async function openClient(name) {
        clientSequence += 1;
        const email = `workflow.${clientSequence}@example.test`;
        const start = mails.length;
        const response = await admin
            .post('/api/clients')
            .send({ name, email, password: CLIENT_PASSWORD })
            .expect(201);
        const body = record(response.body, 'opened account');
        return {
            accountId: text(body, 'accountId'),
            email: text(body, 'email'),
            signInPassword: await readWelcomePassword(email, start),
        };
    }
    async function readWelcomePassword(email, start) {
        for (let tries = 0; tries < 50 && !mails.slice(start).some((item) => item.to === email); tries += 1) {
            await wait(50);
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
    async function rewindStep(accountId) {
        const connection = app.get((0, mongoose_1.getConnectionToken)());
        await connection
            .collection('accounts')
            .updateOne({ accountId }, { $set: { mfaLastStep: (0, totp_1.totpStep)() - 5 } });
    }
});
function decodeMail(body) {
    return body
        .replace(/=\r?\n/g, '')
        .replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}
function binary(response, callback) {
    const chunks = [];
    const stream = response;
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => callback(null, Buffer.concat(chunks)));
}
//# sourceMappingURL=workflows.integration.test.js.map