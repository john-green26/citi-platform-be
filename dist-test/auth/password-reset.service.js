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
exports.PasswordResetService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const mongoose_2 = require("mongoose");
const rules_1 = require("../wealth/rules");
const schemas_1 = require("../wealth/schemas");
const admin_notify_service_1 = require("./admin-notify.service");
const auth_service_1 = require("./auth.service");
const mail_service_1 = require("./mail.service");
const messages_1 = require("./messages");
const mfa_service_1 = require("./mfa.service");
const password_reset_1 = require("./password-reset");
const BCRYPT_ROUNDS = 12;
let PasswordResetService = class PasswordResetService {
    config;
    mail;
    auth;
    mfa;
    alerts;
    accounts;
    resets;
    audits;
    constructor(config, mail, auth, mfa, alerts, accounts, resets, audits) {
        this.config = config;
        this.mail = mail;
        this.auth = auth;
        this.mfa = mfa;
        this.alerts = alerts;
        this.accounts = accounts;
        this.resets = resets;
        this.audits = audits;
    }
    async request(email, ip) {
        if (!this.mail.isConfigured()) {
            throw new common_1.ServiceUnavailableException((0, password_reset_1.passwordResetRefusal)(this.config.get('MAIL_HOST'), this.config.get('MAIL_FROM')));
        }
        const ttlMs = (0, password_reset_1.resetTtlMs)(this.config.get('PASSWORD_RESET_TTL_MINUTES'));
        const minutes = Math.round(ttlMs / 60_000);
        const normalised = email.trim().toLowerCase();
        const account = await this.accounts
            .findOne({ email: normalised, status: 'Active' })
            .lean();
        if (!account)
            return { sent: true, expiresInMinutes: minutes };
        const token = (0, password_reset_1.newResetToken)();
        const tokenHash = (0, password_reset_1.hashResetToken)(token);
        const expiresAt = new Date(Date.now() + ttlMs);
        await this.resets.updateMany({ accountId: account.accountId, usedAt: null }, { $set: { usedAt: new Date() } });
        await this.resets.create({
            tokenHash,
            accountId: account.accountId,
            expiresAt,
            usedAt: null,
            requestIp: ip,
        });
        const base = (0, password_reset_1.resetLinkBase)(this.config.get('APP_URL'), this.config.get('CORS_ORIGIN'));
        const message = (0, password_reset_1.resetEmail)({ link: (0, password_reset_1.resetLink)(base, token), minutes });
        try {
            await this.mail.send({ to: account.email, ...message });
        }
        catch (error) {
            await this.resets.deleteOne({ tokenHash });
            console.error(`Password reset email failed: ${error instanceof Error ? error.message : 'send error'}`);
            throw new common_1.BadGatewayException(password_reset_1.PASSWORD_RESET_SEND_FAILED);
        }
        await this.audits.create({
            actorId: account.accountId,
            action: 'PASSWORD_RESET_REQUESTED',
            entityType: 'CLIENT',
            entityId: account.accountId,
            previousValue: null,
            newValue: { expiresAt },
            ipAddress: ip,
            timestamp: new Date(),
            description: 'Sent a password reset link.',
        });
        return { sent: true, expiresInMinutes: minutes };
    }
    async validate(token) {
        const { reset, account } = await this.liveToken(token);
        return {
            valid: true,
            email: (0, password_reset_1.maskEmail)(account.email),
            expiresAt: reset.expiresAt,
            mfaRequired: account.mfaEnabled,
        };
    }
    async complete(input) {
        this.assertPassword(input.password, input.confirm);
        const { reset, account } = await this.liveToken(input.token);
        if (account.mfaEnabled) {
            await this.mfa.assertSignInCode(account.accountId, input.code);
        }
        const spent = await this.resets.findOneAndUpdate({ _id: reset._id, usedAt: null, expiresAt: { $gt: new Date() } }, { $set: { usedAt: new Date() } }, { returnDocument: 'after' });
        if (!spent)
            throw new common_1.GoneException(password_reset_1.PASSWORD_RESET_SPENT);
        const passwordHash = await bcryptjs_1.default.hash(input.password, BCRYPT_ROUNDS);
        await this.accounts.updateOne({ accountId: account.accountId }, { passwordHash, passwordUpdated: true });
        await this.auth.revokeSessions(account.accountId);
        await this.auth.clearSignInLock(account.email);
        await this.audits.create({
            actorId: account.accountId,
            action: 'PASSWORD_RESET',
            entityType: 'CLIENT',
            entityId: account.accountId,
            previousValue: null,
            newValue: { accountId: account.accountId },
            ipAddress: input.ip,
            timestamp: new Date(),
            description: 'Password reset from an emailed link.',
        });
        await this.alerts.notify({
            key: `password-reset-${account.accountId}-${Date.now()}`,
            title: 'Password reset',
            body: `Account ${account.accountId} reset their password from an emailed link. Every session was signed out.`,
            href: '/admin/clients',
        });
        return { status: 'Updated' };
    }
    async liveToken(token) {
        if (!(0, password_reset_1.isResetTokenShape)(token)) {
            throw new common_1.BadRequestException(password_reset_1.PASSWORD_RESET_INVALID);
        }
        const reset = await this.resets
            .findOne({ tokenHash: (0, password_reset_1.hashResetToken)(token) })
            .lean();
        if (!reset)
            throw new common_1.BadRequestException(password_reset_1.PASSWORD_RESET_INVALID);
        if (reset.usedAt || reset.expiresAt.getTime() <= Date.now()) {
            throw new common_1.GoneException(password_reset_1.PASSWORD_RESET_SPENT);
        }
        const account = await this.accounts
            .findOne({ accountId: reset.accountId })
            .lean();
        if (!account)
            throw new common_1.BadRequestException(password_reset_1.PASSWORD_RESET_INVALID);
        if (account.status !== 'Active') {
            throw new common_1.UnauthorizedException({
                statusCode: 401,
                message: messages_1.INACTIVE_ACCOUNT_MESSAGE,
            });
        }
        return { reset, account };
    }
    assertPassword(password, confirm) {
        if (password.length > 72) {
            throw new common_1.BadRequestException('Use a password of 72 characters or fewer.');
        }
        if (!(0, rules_1.isPasswordAcceptable)((0, rules_1.checkPassword)(password, confirm))) {
            throw new common_1.BadRequestException('Your password should include 8+ characters, an uppercase letter, a lowercase letter, and a number or symbol, and both entries must match.');
        }
    }
};
exports.PasswordResetService = PasswordResetService;
exports.PasswordResetService = PasswordResetService = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(6, (0, mongoose_1.InjectModel)(schemas_1.PasswordReset.name)),
    __param(7, (0, mongoose_1.InjectModel)(schemas_1.AuditLog.name)),
    __metadata("design:paramtypes", [config_1.ConfigService,
        mail_service_1.MailService,
        auth_service_1.AuthService,
        mfa_service_1.MfaService,
        admin_notify_service_1.AdminNotifyService,
        mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model])
], PasswordResetService);
//# sourceMappingURL=password-reset.service.js.map