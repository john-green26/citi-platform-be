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
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const class_validator_1 = require("class-validator");
const http_1 = require("../wealth/http");
const schemas_1 = require("../wealth/schemas");
const auth_service_1 = require("./auth.service");
const current_user_decorator_1 = require("./current-user.decorator");
const email_change_service_1 = require("./email-change.service");
const mfa_service_1 = require("./mfa.service");
const password_reset_service_1 = require("./password-reset.service");
const public_decorator_1 = require("./public.decorator");
const session_cookie_1 = require("./session-cookie");
const CODE_RULE = { message: 'Enter the 6-digit code.' };
class LoginDto {
    email;
    password;
}
__decorate([
    (0, class_validator_1.IsEmail)(),
    __metadata("design:type", String)
], LoginDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(72),
    __metadata("design:type", String)
], LoginDto.prototype, "password", void 0);
class MfaLoginDto {
    challenge;
    code;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^[0-9a-f]{64}$/, {
        message: 'Sign in again to get a new challenge.',
    }),
    __metadata("design:type", String)
], MfaLoginDto.prototype, "challenge", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^\d{6}$/, CODE_RULE),
    __metadata("design:type", String)
], MfaLoginDto.prototype, "code", void 0);
class ForgotPasswordDto {
    email;
}
__decorate([
    (0, class_validator_1.IsEmail)(),
    __metadata("design:type", String)
], ForgotPasswordDto.prototype, "email", void 0);
class ResetPasswordDto {
    token;
    password;
    confirm;
    code;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(128),
    __metadata("design:type", String)
], ResetPasswordDto.prototype, "token", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(72),
    __metadata("design:type", String)
], ResetPasswordDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(72),
    __metadata("design:type", String)
], ResetPasswordDto.prototype, "confirm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^\d{6}$/, CODE_RULE),
    __metadata("design:type", String)
], ResetPasswordDto.prototype, "code", void 0);
class MfaCodeDto {
    code;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^\d{6}$/, CODE_RULE),
    __metadata("design:type", String)
], MfaCodeDto.prototype, "code", void 0);
class MfaDisableDto extends MfaCodeDto {
    password;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(72),
    __metadata("design:type", String)
], MfaDisableDto.prototype, "password", void 0);
class EmailTokenDto {
    token;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^[0-9a-f]{64}$/, {
        message: 'This verification link is not valid.',
    }),
    __metadata("design:type", String)
], EmailTokenDto.prototype, "token", void 0);
let AuthController = class AuthController {
    auth;
    resets;
    mfa;
    emailChanges;
    constructor(auth, resets, mfa, emailChanges) {
        this.auth = auth;
        this.resets = resets;
        this.mfa = mfa;
        this.emailChanges = emailChanges;
    }
    register() {
        throw new common_1.ForbiddenException('Registration is closed. An administrator creates client accounts.');
    }
    async login(body, response) {
        const result = await this.auth.login(body.email, body.password);
        if (result.kind === 'mfa') {
            const challenge = await this.mfa.openChallenge(result.accountId);
            return {
                signedIn: false,
                mfaRequired: true,
                method: 'totp',
                challenge,
                message: 'Enter the 6-digit code from your authenticator app.',
            };
        }
        response.cookie(session_cookie_1.SESSION_COOKIE, result.token, (0, session_cookie_1.sessionCookieOptions)());
        return { signedIn: true, role: result.role };
    }
    async loginWithCode(body, response) {
        const accountId = await this.mfa.completeChallenge(body.challenge, body.code);
        const session = await this.auth.signInVerified(accountId);
        response.cookie(session_cookie_1.SESSION_COOKIE, session.token, (0, session_cookie_1.sessionCookieOptions)());
        return { signedIn: true, role: session.role };
    }
    forgotPassword(body, request) {
        return this.resets.request(body.email, (0, http_1.clientIp)(request));
    }
    validateReset(token) {
        return this.resets.validate(token);
    }
    resetPassword(body, request) {
        return this.resets.complete({
            token: body.token,
            password: body.password,
            confirm: body.confirm,
            code: body.code,
            ip: (0, http_1.clientIp)(request),
        });
    }
    mfaStatus(user) {
        return this.mfa.statusFor(user.accountId);
    }
    enrol(user) {
        return this.mfa.beginEnrolment(user.accountId);
    }
    confirmEnrolment(user, body, request) {
        return this.mfa.confirmEnrolment(user.accountId, body.code, (0, http_1.clientIp)(request));
    }
    disableMfa(user, body, request) {
        return this.mfa.disable(user.accountId, body.password, body.code, (0, http_1.clientIp)(request));
    }
    validateEmail(token) {
        return this.emailChanges.validate(token);
    }
    confirmEmail(body, request) {
        return this.emailChanges.confirm(body.token, (0, http_1.clientIp)(request));
    }
    revokeOtherSessions(user, request) {
        return this.auth.revokeOtherSessions(user.accountId, (0, session_cookie_1.readSessionCookie)(request.cookies), (0, http_1.clientIp)(request));
    }
    async logout(request, response) {
        const token = (0, session_cookie_1.readSessionCookie)(request.cookies);
        await this.auth.logout(typeof token === 'string' ? token : undefined);
        response.clearCookie(session_cookie_1.SESSION_COOKIE, (0, session_cookie_1.clearSessionCookieOptions)());
        return { signedIn: false };
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('register'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "register", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('login'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [LoginDto, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('login/mfa'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [MfaLoginDto, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "loginWithCode", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('forgot-password'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [ForgotPasswordDto, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "forgotPassword", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Get)('reset-password/:token'),
    __param(0, (0, common_1.Param)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "validateReset", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('reset-password'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [ResetPasswordDto, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "resetPassword", null);
__decorate([
    (0, common_1.Get)('mfa'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "mfaStatus", null);
__decorate([
    (0, common_1.Post)('mfa/enroll'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "enrol", null);
__decorate([
    (0, common_1.Post)('mfa/verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        MfaCodeDto, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "confirmEnrolment", null);
__decorate([
    (0, common_1.Post)('mfa/disable'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        MfaDisableDto, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "disableMfa", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Get)('email/confirm/:token'),
    __param(0, (0, common_1.Param)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "validateEmail", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('email/confirm'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [EmailTokenDto, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "confirmEmail", null);
__decorate([
    (0, common_1.Post)('sessions/revoke-others'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "revokeOtherSessions", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('logout'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [auth_service_1.AuthService,
        password_reset_service_1.PasswordResetService,
        mfa_service_1.MfaService,
        email_change_service_1.EmailChangeService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map