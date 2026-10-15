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
exports.MfaService = exports.MFA_CODE_REQUIRED = exports.MFA_CODE_INCORRECT = exports.MFA_CHALLENGE_TTL_MS = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const node_crypto_1 = require("node:crypto");
const mongoose_2 = require("mongoose");
const schemas_1 = require("../wealth/schemas");
const admin_notify_service_1 = require("./admin-notify.service");
const login_throttle_1 = require("./login-throttle");
const password_reset_1 = require("./password-reset");
const rate_limit_service_1 = require("./rate-limit.service");
const totp_1 = require("./totp");
exports.MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;
exports.MFA_CODE_INCORRECT = 'That code is not correct.';
exports.MFA_CODE_REQUIRED = 'Enter the 6-digit code from your authenticator app.';
const DEFAULT_ISSUER = 'Citi Prime Brokerage';
let MfaService = class MfaService {
    config;
    accounts;
    challenges;
    audits;
    alerts;
    throttle;
    constructor(config, rates, accounts, challenges, audits, alerts) {
        this.config = config;
        this.accounts = accounts;
        this.challenges = challenges;
        this.audits = audits;
        this.alerts = alerts;
        this.throttle = new login_throttle_1.LoginThrottle(rates);
    }
    issuer() {
        return this.config.get('MFA_ISSUER')?.trim() || DEFAULT_ISSUER;
    }
    status(account) {
        return (0, password_reset_1.mfaStatus)({
            enrolled: account.mfaEnabled,
            pending: Boolean(account.mfaPendingSecret),
        });
    }
    async statusFor(accountId) {
        const account = await this.accounts
            .findOne({ accountId })
            .select('+mfaPendingSecret mfaEnabled')
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        return this.status(account);
    }
    async beginEnrolment(accountId) {
        const account = await this.accounts.findOne({ accountId }).lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (account.mfaEnabled) {
            throw new common_1.BadRequestException('An authenticator is already enrolled. Turn it off before adding another.');
        }
        const secret = (0, totp_1.generateSecret)();
        await this.accounts.updateOne({ accountId }, { $set: { mfaPendingSecret: secret } });
        return {
            enrolled: false,
            pending: true,
            method: 'totp',
            issuer: this.issuer(),
            account: account.email,
            secret,
            otpauth: (0, totp_1.otpauthUri)({
                issuer: this.issuer(),
                account: account.email,
                secret,
            }),
            digits: totp_1.TOTP_DIGITS,
            period: totp_1.TOTP_PERIOD_SECONDS,
        };
    }
    async confirmEnrolment(accountId, code, ip) {
        const account = await this.accounts
            .findOne({ accountId })
            .select('+mfaPendingSecret')
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (!account.mfaPendingSecret) {
            throw new common_1.BadRequestException('Start enrolment first to get a secret for your authenticator app.');
        }
        const key = `mfa:${accountId}`;
        await this.throttle.assertAllowed(key);
        const step = (0, totp_1.verifyTotp)(account.mfaPendingSecret, code);
        if (step === null) {
            await this.throttle.recordFailure(key);
            await this.throttle.assertAllowed(key);
            throw new common_1.UnauthorizedException(exports.MFA_CODE_INCORRECT);
        }
        await this.throttle.recordSuccess(key);
        await this.accounts.updateOne({ accountId }, {
            $set: {
                mfaSecret: account.mfaPendingSecret,
                mfaPendingSecret: '',
                mfaEnabled: true,
                mfaEnrolledAt: new Date(),
                mfaLastStep: step,
            },
        });
        await this.audit(accountId, accountId, 'MFA_ENROLLED', ip, {
            enrolled: true,
        });
        await this.alerts.notify({
            key: `mfa-enrolled-${accountId}-${Date.now()}`,
            title: 'Authenticator enrolled',
            body: `Account ${accountId} turned on two-factor authentication.`,
            href: '/admin/clients',
        });
        return (0, password_reset_1.mfaStatus)({ enrolled: true });
    }
    async disable(accountId, password, code, ip) {
        const account = await this.accounts
            .findOne({ accountId })
            .select('+passwordHash +mfaSecret')
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (!account.mfaEnabled) {
            throw new common_1.BadRequestException('An authenticator is not enrolled.');
        }
        const matches = await bcryptjs_1.default.compare(password, account.passwordHash);
        if (!matches) {
            throw new common_1.UnauthorizedException('Current password is incorrect.');
        }
        await this.checkCode(account, code);
        await this.accounts.updateOne({ accountId }, {
            $set: {
                mfaSecret: '',
                mfaPendingSecret: '',
                mfaEnabled: false,
                mfaLastStep: -1,
            },
            $unset: { mfaEnrolledAt: 1 },
        });
        await this.audit(accountId, accountId, 'MFA_DISABLED', ip, {
            enrolled: false,
        });
        await this.alerts.notify({
            key: `mfa-disabled-${accountId}-${Date.now()}`,
            title: 'Authenticator turned off',
            body: `Account ${accountId} turned off two-factor authentication.`,
            href: '/admin/clients',
        });
        return (0, password_reset_1.mfaStatus)({ enrolled: false });
    }
    async resetForClient(actorId, accountId, ip) {
        const account = await this.accounts
            .findOne({ accountId, role: { $ne: 'ADMIN' } })
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Client not found');
        await this.accounts.updateOne({ accountId }, {
            $set: {
                mfaSecret: '',
                mfaPendingSecret: '',
                mfaEnabled: false,
                mfaLastStep: -1,
            },
            $unset: { mfaEnrolledAt: 1 },
        });
        await this.challenges.deleteMany({ accountId });
        await this.audit(actorId, accountId, 'MFA_RESET', ip, {
            enrolled: false,
            by: actorId,
        });
        await this.alerts.notify({
            key: `mfa-reset-${accountId}-${Date.now()}`,
            title: 'Authenticator reset',
            body: `An administrator reset two-factor authentication for client ${accountId}.`,
            href: '/admin/clients',
        });
        return (0, password_reset_1.mfaStatus)({ enrolled: false });
    }
    async openChallenge(accountId) {
        const token = (0, node_crypto_1.randomBytes)(32).toString('hex');
        await this.challenges.create({
            token,
            accountId,
            expiresAt: new Date(Date.now() + exports.MFA_CHALLENGE_TTL_MS),
        });
        return token;
    }
    async completeChallenge(token, code) {
        const challenge = await this.challenges
            .findOne({ token, expiresAt: { $gt: new Date() } })
            .lean();
        if (!challenge) {
            throw new common_1.UnauthorizedException('This sign-in has expired. Enter your email and password again.');
        }
        await this.assertSignInCode(challenge.accountId, code);
        await this.challenges.deleteOne({ token });
        return challenge.accountId;
    }
    async assertSignInCode(accountId, code) {
        const account = await this.accounts
            .findOne({ accountId })
            .select('+mfaSecret')
            .lean();
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (!account.mfaEnabled || !account.mfaSecret) {
            throw new common_1.BadRequestException('An authenticator is not enrolled.');
        }
        await this.checkCode(account, code);
    }
    async checkCode(account, code) {
        if (!(0, totp_1.isCodeShape)(code)) {
            throw new common_1.UnauthorizedException(exports.MFA_CODE_REQUIRED);
        }
        const key = `mfa:${account.accountId}`;
        await this.throttle.assertAllowed(key);
        const step = (0, totp_1.verifyTotp)(account.mfaSecret, code, {
            afterStep: account.mfaLastStep ?? -1,
        });
        if (step === null) {
            await this.throttle.recordFailure(key);
            await this.throttle.assertAllowed(key);
            throw new common_1.UnauthorizedException(exports.MFA_CODE_INCORRECT);
        }
        const claimed = await this.accounts.updateOne({ accountId: account.accountId, mfaLastStep: { $lt: step } }, { $set: { mfaLastStep: step } });
        if (claimed.modifiedCount !== 1) {
            await this.throttle.recordFailure(key);
            throw new common_1.UnauthorizedException(exports.MFA_CODE_INCORRECT);
        }
        await this.throttle.recordSuccess(key);
    }
    async audit(actorId, accountId, action, ip, value) {
        await this.audits.create({
            actorId,
            action,
            entityType: 'CLIENT',
            entityId: accountId,
            previousValue: null,
            newValue: value,
            ipAddress: ip,
            timestamp: new Date(),
            description: action === 'MFA_ENROLLED'
                ? 'Enrolled an authenticator app.'
                : action === 'MFA_DISABLED'
                    ? 'Turned off the authenticator app.'
                    : `Administrator ${actorId} reset the authenticator for ${accountId}.`,
        });
    }
};
exports.MfaService = MfaService;
exports.MfaService = MfaService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(3, (0, mongoose_1.InjectModel)(schemas_1.MfaChallenge.name)),
    __param(4, (0, mongoose_1.InjectModel)(schemas_1.AuditLog.name)),
    __metadata("design:paramtypes", [config_1.ConfigService,
        rate_limit_service_1.RateLimitService,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model,
        admin_notify_service_1.AdminNotifyService])
], MfaService);
//# sourceMappingURL=mfa.service.js.map