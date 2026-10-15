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
exports.WealthController = void 0;
exports.pdfResponse = pdfResponse;
const common_1 = require("@nestjs/common");
const class_validator_1 = require("class-validator");
const current_user_decorator_1 = require("../auth/current-user.decorator");
const public_decorator_1 = require("../auth/public.decorator");
const roles_1 = require("../auth/roles");
const session_cookie_1 = require("../auth/session-cookie");
const http_1 = require("./http");
const schemas_1 = require("./schemas");
const admin_service_1 = require("./admin.service");
const wealth_service_1 = require("./wealth.service");
class ProfileDto {
    title;
    firstName;
    lastName;
    email;
    homePhone;
    mobilePhone;
    countryCode;
    houseNumber;
    street;
    town;
    postcode;
    country;
    dateOfBirth;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], ProfileDto.prototype, "title", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], ProfileDto.prototype, "firstName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], ProfileDto.prototype, "lastName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(254),
    __metadata("design:type", String)
], ProfileDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], ProfileDto.prototype, "homePhone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], ProfileDto.prototype, "mobilePhone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(8),
    __metadata("design:type", String)
], ProfileDto.prototype, "countryCode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], ProfileDto.prototype, "houseNumber", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], ProfileDto.prototype, "street", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], ProfileDto.prototype, "town", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(16),
    __metadata("design:type", String)
], ProfileDto.prototype, "postcode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], ProfileDto.prototype, "country", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], ProfileDto.prototype, "dateOfBirth", void 0);
class BankingDto {
    bankName;
    accountHolder;
    accountNumberMasked;
    sortCodeMasked;
    currency;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], BankingDto.prototype, "bankName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], BankingDto.prototype, "accountHolder", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], BankingDto.prototype, "accountNumberMasked", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], BankingDto.prototype, "sortCodeMasked", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], BankingDto.prototype, "currency", void 0);
class AmountDto {
    amount;
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], AmountDto.prototype, "amount", void 0);
class TransferDto {
    amount;
    direction;
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], TransferDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['in', 'out']),
    __metadata("design:type", String)
], TransferDto.prototype, "direction", void 0);
class PasswordDto {
    password;
    confirm;
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PasswordDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PasswordDto.prototype, "confirm", void 0);
function pdfResponse(file) {
    return new common_1.StreamableFile(file.bytes, {
        type: 'application/pdf',
        disposition: `attachment; filename="${file.filename}"`,
        length: file.bytes.length,
    });
}
let WealthController = class WealthController {
    wealth;
    admin;
    constructor(wealth, admin) {
        this.wealth = wealth;
        this.admin = admin;
    }
    health() {
        return this.wealth.health();
    }
    bootstrap(user) {
        return this.wealth.bootstrap(user.accountId);
    }
    account(user) {
        return this.wealth.getAccount(user.accountId);
    }
    updateAccount(user, body, request) {
        return this.wealth.updateAccount(user.accountId, body, (0, http_1.clientIp)(request));
    }
    banking(user) {
        return this.wealth.getBanking(user.accountId);
    }
    updateBanking(user, body) {
        return this.wealth.updateBanking(user.accountId, body);
    }
    portfolio(user) {
        return this.wealth.portfolio(user.accountId);
    }
    transactions(user, scope, clientId, q, status, type, page, limit, skip) {
        if ((0, roles_1.roleOf)(user) === 'ADMIN') {
            return this.admin.listTransactions({
                clientId,
                q,
                status,
                type,
                page,
                limit,
                skip,
            });
        }
        return this.wealth.listTransactions(user.accountId, scope, {
            limit,
            skip,
        });
    }
    transaction(user, reference, clientId) {
        if ((0, roles_1.roleOf)(user) === 'ADMIN')
            return this.admin.getTransaction(reference, user, clientId);
        return this.wealth.getTransaction(user.accountId, reference);
    }
    deposit(user, body) {
        return this.wealth.createDeposit(user.accountId, body.amount);
    }
    withdrawal(user, body) {
        return this.wealth.createWithdrawal(user.accountId, body.amount);
    }
    transfer(user, key, body) {
        return this.wealth.transfer(user.accountId, key, body.amount, body.direction);
    }
    documents(user) {
        return this.wealth.listDocuments(user.accountId);
    }
    document(user, slug) {
        return this.wealth.getDocument(user.accountId, slug);
    }
    async documentPdf(user, slug) {
        return pdfResponse(await this.wealth.statement(user.accountId, slug));
    }
    async latestStatement(user) {
        return pdfResponse(await this.wealth.statement(user.accountId, 'statement'));
    }
    requests(user) {
        return this.wealth.listRequests(user.accountId);
    }
    requestFunding() {
        return this.wealth.requestFunding();
    }
    requestAllocation() {
        return this.wealth.requestAllocation();
    }
    cancelRequest() {
        return this.wealth.cancelRequest();
    }
    notifications(user) {
        return this.wealth.listNotifications(user.accountId);
    }
    readNotifications(user) {
        return this.wealth.markNotificationsRead(user.accountId);
    }
    password(user, body, request) {
        return this.wealth.setPassword(user.accountId, body.password, body.confirm, (0, session_cookie_1.readSessionCookie)(request.cookies), (0, http_1.clientIp)(request));
    }
};
exports.WealthController = WealthController;
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Get)('health'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "health", null);
__decorate([
    (0, common_1.Get)('bootstrap'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "bootstrap", null);
__decorate([
    (0, common_1.Get)('account'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "account", null);
__decorate([
    (0, common_1.Patch)('account'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        ProfileDto, Object]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "updateAccount", null);
__decorate([
    (0, common_1.Get)('banking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "banking", null);
__decorate([
    (0, common_1.Patch)('banking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, BankingDto]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "updateBanking", null);
__decorate([
    (0, common_1.Get)('portfolio'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "portfolio", null);
__decorate([
    (0, common_1.Get)('transactions'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('scope')),
    __param(2, (0, common_1.Query)('clientId')),
    __param(3, (0, common_1.Query)('q')),
    __param(4, (0, common_1.Query)('status')),
    __param(5, (0, common_1.Query)('type')),
    __param(6, (0, common_1.Query)('page')),
    __param(7, (0, common_1.Query)('limit')),
    __param(8, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, String, String, String, String, String, String, String]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "transactions", null);
__decorate([
    (0, common_1.Get)('transactions/:reference'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('reference')),
    __param(2, (0, common_1.Query)('clientId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, String]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "transaction", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('funding/deposits'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, AmountDto]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "deposit", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('funding/withdrawals'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, AmountDto]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "withdrawal", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('investments/:key/transfers'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('key')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, TransferDto]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "transfer", null);
__decorate([
    (0, common_1.Get)('documents'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "documents", null);
__decorate([
    (0, common_1.Get)('documents/:slug'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "document", null);
__decorate([
    (0, common_1.Get)('documents/:slug/pdf'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String]),
    __metadata("design:returntype", Promise)
], WealthController.prototype, "documentPdf", null);
__decorate([
    (0, common_1.Get)('statements/latest'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", Promise)
], WealthController.prototype, "latestStatement", null);
__decorate([
    (0, roles_1.Roles)('CLIENT'),
    (0, common_1.Get)('funding/requests'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "requests", null);
__decorate([
    (0, roles_1.Roles)('CLIENT'),
    (0, common_1.Post)('funding/requests'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "requestFunding", null);
__decorate([
    (0, roles_1.Roles)('CLIENT'),
    (0, common_1.Post)('allocations/requests'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "requestAllocation", null);
__decorate([
    (0, roles_1.Roles)('CLIENT'),
    (0, common_1.Post)('funding/requests/:reference/cancel'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "cancelRequest", null);
__decorate([
    (0, common_1.Get)('notifications'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "notifications", null);
__decorate([
    (0, common_1.Post)('notifications/read'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "readNotifications", null);
__decorate([
    (0, common_1.Post)('security/password'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        PasswordDto, Object]),
    __metadata("design:returntype", void 0)
], WealthController.prototype, "password", null);
exports.WealthController = WealthController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [wealth_service_1.WealthService,
        admin_service_1.AdminService])
], WealthController);
//# sourceMappingURL=wealth.controller.js.map