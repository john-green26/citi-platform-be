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
exports.AuthService = void 0;
exports.splitName = splitName;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const class_validator_1 = require("class-validator");
const node_crypto_1 = require("node:crypto");
const mongoose_2 = require("mongoose");
const rules_1 = require("../wealth/rules");
const figures_1 = require("../wealth/figures");
const schemas_1 = require("../wealth/schemas");
const admin_password_1 = require("./admin-password");
const login_throttle_1 = require("./login-throttle");
const messages_1 = require("./messages");
const admin_notify_service_1 = require("./admin-notify.service");
const mail_service_1 = require("./mail.service");
const password_reset_1 = require("./password-reset");
const rate_limit_service_1 = require("./rate-limit.service");
const welcome_email_1 = require("./welcome-email");
const roles_1 = require("./roles");
const session_cookie_1 = require("./session-cookie");
const BCRYPT_ROUNDS = 12;
const DEFAULT_ADMIN_EMAIL = 'admin@platform.com';
function splitName(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return {
        firstName: parts[0] ?? '',
        lastName: parts.slice(1).join(' '),
    };
}
let AuthService = class AuthService {
    config;
    connection;
    rates;
    accounts;
    sessions;
    banking;
    investments;
    documents;
    audits;
    alerts;
    mail;
    throttle;
    dummyHash = bcryptjs_1.default.hashSync('invalid-password-placeholder', BCRYPT_ROUNDS);
    constructor(config, connection, rates, accounts, sessions, banking, investments, documents, audits, alerts, mail) {
        this.config = config;
        this.connection = connection;
        this.rates = rates;
        this.accounts = accounts;
        this.sessions = sessions;
        this.banking = banking;
        this.investments = investments;
        this.documents = documents;
        this.audits = audits;
        this.alerts = alerts;
        this.mail = mail;
        this.throttle = new login_throttle_1.LoginThrottle(this.rates);
    }
    async onModuleInit() {
        await this.ensurePlatformAdmin(false);
    }
    async seedAdmin() {
        const result = await this.ensurePlatformAdmin(true);
        return {
            status: result.status === 'reset' ? 'reset' : 'created',
            email: result.email,
        };
    }
    adminCredentials() {
        const configuredEmail = this.config.get('ADMIN_EMAIL')?.trim();
        const configuredPassword = this.config.get('ADMIN_PASSWORD');
        return {
            email: (configuredEmail || DEFAULT_ADMIN_EMAIL).toLowerCase(),
            password: configuredPassword === undefined || configuredPassword === ''
                ? admin_password_1.DEFAULT_ADMIN_PASSWORD
                : configuredPassword,
        };
    }
    async ensurePlatformAdmin(reset) {
        const { email, password } = this.adminCredentials();
        (0, admin_password_1.assertDeployableAdminPassword)(password);
        if (!(0, class_validator_1.isEmail)(email)) {
            throw new Error('ADMIN_EMAIL must be a valid email address.');
        }
        if (password.length > 72) {
            throw new Error('ADMIN_PASSWORD must be 72 characters or fewer.');
        }
        try {
            this.assertPassword(password);
        }
        catch {
            throw new Error('ADMIN_PASSWORD does not meet the password rules.');
        }
        let existing = await this.accounts.findOne({ email }).lean();
        if (!existing) {
            try {
                await this.openAccount({
                    name: 'Platform Admin',
                    email,
                    password,
                    role: 'ADMIN',
                    actorId: 'system',
                    ip: '',
                    action: 'ADMIN_BOOTSTRAPPED',
                });
                return { status: 'created', email };
            }
            catch (error) {
                if (!(error instanceof common_1.ConflictException))
                    throw error;
                existing = await this.accounts.findOne({ email }).lean();
                if (!existing)
                    throw error;
            }
        }
        if (!reset) {
            if ((0, roles_1.roleOf)(existing) !== 'ADMIN') {
                await this.accounts.updateOne({ accountId: existing.accountId }, {
                    role: 'ADMIN',
                    userId: existing.userId || existing.accountId,
                });
                await this.audits.create({
                    actorId: 'system',
                    action: 'ADMIN_BOOTSTRAPPED',
                    entityType: 'CLIENT',
                    entityId: existing.accountId,
                    previousValue: { role: (0, roles_1.roleOf)(existing) },
                    newValue: { role: 'ADMIN', email, accountId: existing.accountId },
                    ipAddress: '',
                    timestamp: new Date(),
                    description: 'Promoted an existing account to administrator.',
                });
            }
            return { status: 'unchanged', email };
        }
        const passwordHash = await bcryptjs_1.default.hash(password, BCRYPT_ROUNDS);
        await this.accounts.updateOne({ accountId: existing.accountId }, {
            role: 'ADMIN',
            passwordHash,
            userId: existing.userId || existing.accountId,
        });
        await this.audits.create({
            actorId: 'system',
            action: 'ADMIN_SEEDED',
            entityType: 'CLIENT',
            entityId: existing.accountId,
            previousValue: { role: (0, roles_1.roleOf)(existing) },
            newValue: { role: 'ADMIN', email, accountId: existing.accountId },
            ipAddress: '',
            timestamp: new Date(),
            description: 'Reset the administrator account from seed:admin.',
        });
        return { status: 'reset', email };
    }
    async createClient(input) {
        if (!this.mail.isConfigured()) {
            throw new common_1.ServiceUnavailableException(welcome_email_1.WELCOME_UNAVAILABLE);
        }
        const password = (0, welcome_email_1.temporaryPassword)();
        const opened = await this.openAccount({
            ...input,
            password,
            role: 'CLIENT',
            action: 'CLIENT_CREATED',
        });
        const message = (0, welcome_email_1.welcomeEmail)({
            name: opened.displayName,
            email: opened.email,
            password,
            loginUrl: (0, password_reset_1.resetLinkBase)(this.config.get('APP_URL'), this.config.get('CORS_ORIGIN')),
        });
        try {
            await this.mail.send({
                to: opened.email,
                ...message,
                attachments: [
                    {
                        filename: 'client-welcome-header.png',
                        content: (0, welcome_email_1.welcomeHeaderBytes)(),
                        cid: welcome_email_1.WELCOME_HEADER_CID,
                        contentType: 'image/png',
                    },
                ],
            });
        }
        catch (error) {
            await this.deleteOpenedAccount(opened.accountId);
            const detail = error instanceof Error ? error.message : 'send error';
            console.error(`Welcome email failed: ${detail.split(password).join('[redacted]')}`);
            throw new common_1.BadGatewayException(welcome_email_1.WELCOME_SEND_FAILED);
        }
        await this.audits.create({
            actorId: input.actorId,
            action: 'WELCOME_SENT',
            entityType: 'CLIENT',
            entityId: opened.accountId,
            previousValue: null,
            newValue: { email: opened.email },
            ipAddress: input.ip,
            timestamp: new Date(),
            description: 'Sent the account welcome email.',
        });
        return opened;
    }
    async login(email, password) {
        const normalised = email.trim().toLowerCase();
        const attempts = `signin:${normalised}`;
        await this.throttle.assertAllowed(attempts);
        const account = await this.accounts
            .findOne({ email: normalised })
            .select('+passwordHash')
            .lean();
        const hash = account?.passwordHash || this.dummyHash;
        const matches = await bcryptjs_1.default.compare(password, hash);
        if (!account || !matches || account.status !== 'Active') {
            await this.throttle.recordFailure(attempts);
            await this.throttle.assertAllowed(attempts);
            if (!account || !matches) {
                throw new common_1.UnauthorizedException('Email or password is incorrect.');
            }
            throw new common_1.UnauthorizedException({
                statusCode: 401,
                message: messages_1.INACTIVE_ACCOUNT_MESSAGE,
            });
        }
        await this.throttle.recordSuccess(attempts);
        if (account.mfaEnabled) {
            return {
                kind: 'mfa',
                accountId: account.accountId,
                role: (0, roles_1.roleOf)(account),
            };
        }
        return {
            kind: 'session',
            token: await this.openSession(account.accountId),
            role: (0, roles_1.roleOf)(account),
        };
    }
    async signInVerified(accountId) {
        const account = await this.accounts.findOne({ accountId }).lean();
        if (!account || account.status !== 'Active') {
            throw new common_1.UnauthorizedException({
                statusCode: 401,
                message: messages_1.INACTIVE_ACCOUNT_MESSAGE,
            });
        }
        return { token: await this.openSession(accountId), role: (0, roles_1.roleOf)(account) };
    }
    async clearSignInLock(email) {
        await this.throttle.recordSuccess(`signin:${email.trim().toLowerCase()}`);
    }
    async revokeSessions(accountId, keepToken) {
        const filter = {
            accountId,
        };
        if (keepToken)
            filter.token = { $ne: keepToken };
        const result = await this.sessions.updateMany(filter, {
            $set: { revokedAt: new Date() },
        });
        return result.modifiedCount;
    }
    async revokeOtherSessions(accountId, keepToken, ip) {
        if (!keepToken)
            throw new common_1.UnauthorizedException();
        const revoked = await this.revokeSessions(accountId, keepToken);
        await this.audits.create({
            actorId: accountId,
            action: 'SESSIONS_REVOKED',
            entityType: 'CLIENT',
            entityId: accountId,
            previousValue: null,
            newValue: { revoked },
            ipAddress: ip,
            timestamp: new Date(),
            description: 'Signed out every other session. The current session was kept.',
        });
        await this.alerts.notify({
            key: `sessions-${accountId}-${Date.now()}`,
            title: 'Other sessions signed out',
            body: `Account ${accountId} signed out ${revoked} other session${revoked === 1 ? '' : 's'}.`,
            href: '/admin/clients',
        });
        return { revoked };
    }
    async logout(token) {
        if (token)
            await this.sessions.deleteOne({ token });
    }
    async replaceAdministratorPassword(input) {
        const actor = await this.accounts
            .findOne({ accountId: input.actorId })
            .select('+passwordHash');
        if (!actor?.passwordHash)
            throw new common_1.UnauthorizedException();
        const currentMatches = await bcryptjs_1.default.compare(input.currentPassword, actor.passwordHash);
        if (!currentMatches) {
            throw new common_1.UnauthorizedException('Current password is incorrect.');
        }
        if (input.actorId === input.targetId) {
            throw new common_1.BadRequestException('Use security settings to change your own password.');
        }
        const target = await this.accounts.findOne({ accountId: input.targetId });
        if (!target || (0, roles_1.roleOf)(target) !== 'ADMIN') {
            throw new common_1.NotFoundException('Administrator not found.');
        }
        this.assertPassword(input.password);
        const passwordHash = await bcryptjs_1.default.hash(input.password, BCRYPT_ROUNDS);
        await this.accounts.updateOne({ accountId: target.accountId }, { passwordHash, passwordUpdated: true });
        await this.revokeSessions(target.accountId);
        await this.audits.create({
            actorId: input.actorId,
            action: 'PASSWORD_CHANGED',
            entityType: 'CLIENT',
            entityId: target.accountId,
            previousValue: null,
            newValue: { accountId: target.accountId, role: 'ADMIN' },
            ipAddress: input.ip,
            timestamp: new Date(),
            description: `Set a new password for administrator ${target.accountId}`,
        });
        await this.alerts.notify({
            key: `password-admin-${target.accountId}-${Date.now()}`,
            title: 'Administrator password changed',
            body: `The password for administrator ${target.accountId} was replaced. Their sessions were signed out.`,
            href: '/admin/settings',
        });
        return { status: 'Updated' };
    }
    async openAccount(input) {
        const { firstName, lastName } = splitName(input.name);
        if (!firstName)
            throw new common_1.BadRequestException('Enter a name.');
        this.assertPassword(input.password);
        const email = input.email.trim().toLowerCase();
        const passwordHash = await bcryptjs_1.default.hash(input.password, BCRYPT_ROUNDS);
        for (let attempt = 0; attempt < 5; attempt += 1) {
            const accountId = String((0, node_crypto_1.randomInt)(10_000_000, 100_000_000));
            const session = await this.connection.startSession();
            try {
                session.startTransaction();
                await this.accounts.create([
                    {
                        accountId,
                        userId: accountId,
                        email,
                        passwordHash,
                        firstName,
                        lastName,
                        role: input.role,
                        membership: input.role === 'ADMIN' ? 'Staff' : 'Gold',
                        accountType: input.role === 'ADMIN' ? 'Administrator' : 'Personal · Gold',
                        baseCurrency: 'GBP · British pound',
                        status: 'Active',
                        availableCash: 0,
                        passwordUpdated: input.role === 'ADMIN',
                    },
                ], { session });
                await this.banking.create([{ accountId, currency: 'GBP · British pound' }], { session });
                await this.investments.insertMany(figures_1.PRODUCTS.map((product) => ({
                    accountId,
                    clientId: accountId,
                    key: product.key,
                    investmentId: `${accountId}:${product.key}`,
                    name: product.name,
                    category: product.category,
                    type: product.category,
                    mask: (0, figures_1.productMask)(accountId, product.salt),
                    invested: 0,
                    currentValue: 0,
                    profit: 0,
                    profitLabel: product.profitLabel,
                    status: 'Active',
                    currency: 'GBP',
                    createdBy: input.actorId,
                    updatedBy: input.actorId,
                })), { session });
                if (input.role === 'CLIENT') {
                    await this.documents.create([
                        {
                            accountId,
                            slug: 'account-opening',
                            title: 'Account opening confirmation',
                            subtitle: 'Personal account',
                            category: 'Account',
                            period: `Personal account •••• ${accountId.slice(-4)}`,
                        },
                    ], { session });
                }
                await this.audits.create([
                    {
                        actorId: input.actorId,
                        action: input.action,
                        entityType: 'CLIENT',
                        entityId: accountId,
                        previousValue: null,
                        newValue: {
                            accountId,
                            email,
                            firstName,
                            lastName,
                            role: input.role,
                        },
                        ipAddress: input.ip,
                        timestamp: new Date(),
                        description: input.action === 'ADMIN_BOOTSTRAPPED'
                            ? 'Seeded an administrator account.'
                            : `Created client account ${accountId}`,
                    },
                ], { session });
                await session.commitTransaction();
                const opened = {
                    accountId,
                    email,
                    firstName,
                    lastName,
                    displayName: [firstName, lastName].filter(Boolean).join(' '),
                    role: input.role,
                    status: 'Active',
                    availableCash: 0,
                };
                return opened;
            }
            catch (error) {
                await session.abortTransaction().catch(() => undefined);
                if (duplicateField(error) === 'email') {
                    throw new common_1.ConflictException('An account with that email already exists.');
                }
                if (duplicateField(error) === 'accountId' && attempt < 4)
                    continue;
                throw error;
            }
            finally {
                await session.endSession();
            }
        }
        throw new common_1.ConflictException('Could not open an account. Try again.');
    }
    assertPassword(password) {
        if (password.length > 72) {
            throw new common_1.BadRequestException('Use a password of 72 characters or fewer.');
        }
        const check = (0, rules_1.checkPassword)(password, password);
        if (!(0, rules_1.isPasswordAcceptable)(check)) {
            throw new common_1.BadRequestException('Use 8 or more characters with an uppercase letter, a lowercase letter, and a number or symbol.');
        }
    }
    async deleteOpenedAccount(accountId) {
        await this.accounts.deleteOne({ accountId });
        await this.banking.deleteOne({ accountId });
        await this.investments.deleteMany({ accountId });
        await this.documents.deleteMany({ accountId });
        await this.audits.deleteMany({ entityId: accountId });
    }
    async openSession(accountId) {
        const token = (0, node_crypto_1.randomBytes)(32).toString('hex');
        await this.sessions.create({
            token,
            accountId,
            expiresAt: new Date(Date.now() + session_cookie_1.SESSION_TTL_MS),
        });
        return token;
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, mongoose_1.InjectConnection)()),
    __param(3, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(4, (0, mongoose_1.InjectModel)(schemas_1.Session.name)),
    __param(5, (0, mongoose_1.InjectModel)(schemas_1.Banking.name)),
    __param(6, (0, mongoose_1.InjectModel)(schemas_1.Investment.name)),
    __param(7, (0, mongoose_1.InjectModel)(schemas_1.AccountDocumentRecord.name)),
    __param(8, (0, mongoose_1.InjectModel)(schemas_1.AuditLog.name)),
    __metadata("design:paramtypes", [config_1.ConfigService,
        mongoose_2.Connection,
        rate_limit_service_1.RateLimitService,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        admin_notify_service_1.AdminNotifyService,
        mail_service_1.MailService])
], AuthService);
function duplicateField(error) {
    if (typeof error !== 'object' || error === null || !('code' in error))
        return undefined;
    if (error.code !== 11000)
        return undefined;
    const pattern = error
        .keyPattern;
    return pattern ? Object.keys(pattern)[0] : undefined;
}
//# sourceMappingURL=auth.service.js.map