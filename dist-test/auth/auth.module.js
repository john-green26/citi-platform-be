"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const mongoose_1 = require("@nestjs/mongoose");
const schemas_1 = require("../wealth/schemas");
const admin_notify_service_1 = require("./admin-notify.service");
const auth_controller_1 = require("./auth.controller");
const auth_guard_1 = require("./auth.guard");
const auth_service_1 = require("./auth.service");
const email_change_service_1 = require("./email-change.service");
const mail_service_1 = require("./mail.service");
const mfa_service_1 = require("./mfa.service");
const password_reset_service_1 = require("./password-reset.service");
const rate_limit_module_1 = require("./rate-limit.module");
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_1.Module)({
        imports: [
            rate_limit_module_1.RateLimitModule,
            mongoose_1.MongooseModule.forFeature([
                { name: schemas_1.Account.name, schema: schemas_1.AccountSchema },
                { name: schemas_1.Session.name, schema: schemas_1.SessionSchema },
                { name: schemas_1.Banking.name, schema: schemas_1.BankingSchema },
                { name: schemas_1.Investment.name, schema: schemas_1.InvestmentSchema },
                { name: schemas_1.AccountDocumentRecord.name, schema: schemas_1.AccountDocumentSchema },
                { name: schemas_1.AuditLog.name, schema: schemas_1.AuditLogSchema },
                { name: schemas_1.PasswordReset.name, schema: schemas_1.PasswordResetSchema },
                { name: schemas_1.MfaChallenge.name, schema: schemas_1.MfaChallengeSchema },
                { name: schemas_1.EmailChange.name, schema: schemas_1.EmailChangeSchema },
                { name: schemas_1.Notification.name, schema: schemas_1.NotificationSchema },
            ]),
        ],
        controllers: [auth_controller_1.AuthController],
        providers: [
            auth_service_1.AuthService,
            mail_service_1.MailService,
            mfa_service_1.MfaService,
            password_reset_service_1.PasswordResetService,
            email_change_service_1.EmailChangeService,
            admin_notify_service_1.AdminNotifyService,
            { provide: core_1.APP_GUARD, useClass: auth_guard_1.AuthGuard },
        ],
        exports: [
            auth_service_1.AuthService,
            mfa_service_1.MfaService,
            mail_service_1.MailService,
            email_change_service_1.EmailChangeService,
            admin_notify_service_1.AdminNotifyService,
        ],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map