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
exports.AdminController = void 0;
const common_1 = require("@nestjs/common");
const current_user_decorator_1 = require("../auth/current-user.decorator");
const mfa_service_1 = require("../auth/mfa.service");
const roles_1 = require("../auth/roles");
const http_1 = require("./http");
const schemas_1 = require("./schemas");
const wealth_controller_1 = require("./wealth.controller");
const wealth_service_1 = require("./wealth.service");
const admin_dto_1 = require("./admin.dto");
const admin_service_1 = require("./admin.service");
let AdminController = class AdminController {
    admin;
    wealth;
    mfa;
    constructor(admin, wealth, mfa) {
        this.admin = admin;
        this.wealth = wealth;
        this.mfa = mfa;
    }
    summary() {
        return this.admin.summary();
    }
    reports() {
        return this.admin.reports();
    }
    settings(user) {
        return this.admin.settings(user.accountId);
    }
    clients(query) {
        return this.admin.listClients(query);
    }
    createClient(user, body, request) {
        return this.admin.createClient(user.accountId, body, (0, http_1.clientIp)(request));
    }
    client(id) {
        return this.admin.getClient(id);
    }
    setClientStatus(user, id, body, request) {
        return this.admin.setClientStatus(user.accountId, id, body.status, (0, http_1.clientIp)(request));
    }
    clientTransactions(id, query) {
        return this.admin.listTransactions({ ...query, clientId: id });
    }
    clientInvestments(id, query) {
        return this.admin.listInvestments({ ...query, clientId: id }, {
            accountId: id,
            role: 'ADMIN',
        });
    }
    clientBonds(id) {
        return this.admin.listBonds({ accountId: id, role: 'ADMIN' }, {
            clientId: id,
        });
    }
    clientStocks(id) {
        return this.admin.listStocks({ accountId: id, role: 'ADMIN' }, {
            clientId: id,
        });
    }
    async clientDocuments(id) {
        await this.admin.getClientAccount(id);
        return this.wealth.listDocuments(id);
    }
    async clientDocumentPdf(id, slug) {
        await this.admin.getClientAccount(id);
        return (0, wealth_controller_1.pdfResponse)(await this.wealth.statement(id, slug));
    }
    async clientRequests(id) {
        await this.admin.getClientAccount(id);
        return this.wealth.listRequests(id);
    }
    resetClientMfa(user, id, request) {
        return this.mfa.resetForClient(user.accountId, id, (0, http_1.clientIp)(request));
    }
    createTransaction(user, body, request) {
        return this.admin.createTransaction(user.accountId, body, (0, http_1.clientIp)(request));
    }
    updateTransaction(user, id, body, clientId, request) {
        return this.admin.updateTransaction(user.accountId, id, {
            ...body,
            clientId: body.clientId ??
                (typeof clientId === 'string' ? clientId : undefined),
        }, (0, http_1.clientIp)(request));
    }
    investments(user, query) {
        return this.admin.listInvestments(query, user);
    }
    investment(user, id) {
        return this.admin.getInvestment(user, id);
    }
    administrators() {
        return this.admin.listAdministrators();
    }
    setAdministratorPassword(user, id, body, request) {
        return this.admin.setAdministratorPassword(user.accountId, id, body.password, body.currentPassword, (0, http_1.clientIp)(request));
    }
    createInvestment(user, body, request) {
        return this.admin.createInvestment(user.accountId, body, (0, http_1.clientIp)(request));
    }
    updateInvestment(user, id, body, request) {
        return this.admin.updateInvestment(user.accountId, id, body, (0, http_1.clientIp)(request));
    }
    bonds(user, query) {
        return this.admin.listBonds(user, query);
    }
    bond(user, id) {
        return this.admin.getBond(user, id);
    }
    createBond(user, body, request) {
        return this.admin.createBond(user.accountId, body, (0, http_1.clientIp)(request));
    }
    updateBond(user, id, body, request) {
        return this.admin.updateBond(user.accountId, id, body, (0, http_1.clientIp)(request));
    }
    bondInvestors(id) {
        return this.admin.bondInvestors(id);
    }
    stocks(user, query) {
        return this.admin.listStocks(user, query);
    }
    stock(user, id) {
        return this.admin.getStock(user, id);
    }
    createStock(user, body, request) {
        return this.admin.createStock(user.accountId, body, (0, http_1.clientIp)(request));
    }
    updateStock(user, id, body, request) {
        return this.admin.updateStock(user.accountId, id, body, (0, http_1.clientIp)(request));
    }
    audits(query) {
        return this.admin.listAudits(query);
    }
};
exports.AdminController = AdminController;
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('admin/summary'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "summary", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('admin/reports'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "reports", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('admin/settings'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "settings", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [admin_dto_1.ListQueryDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "clients", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('clients'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        admin_dto_1.CreateClientDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createClient", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "client", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Patch)('clients/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, admin_dto_1.UpdateClientDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "setClientStatus", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/transactions'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, admin_dto_1.ListQueryDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "clientTransactions", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/investments'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, admin_dto_1.ListQueryDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "clientInvestments", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/bonds'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "clientBonds", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/stocks'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "clientStocks", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/documents'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "clientDocuments", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/documents/:slug/pdf'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "clientDocumentPdf", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('clients/:id/requests'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "clientRequests", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('clients/:id/mfa/reset'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "resetClientMfa", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('transactions'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        admin_dto_1.CreateTransactionDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createTransaction", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Patch)('transactions/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Query)('clientId')),
    __param(4, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, admin_dto_1.UpdateTransactionDto, Object, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateTransaction", null);
__decorate([
    (0, common_1.Get)('investments'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, admin_dto_1.ListQueryDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "investments", null);
__decorate([
    (0, common_1.Get)('investments/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "investment", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('admins'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "administrators", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('admins/:id/password'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, admin_dto_1.SetAdminPasswordDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "setAdministratorPassword", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('investments'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        admin_dto_1.CreateInvestmentDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createInvestment", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Patch)('investments/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, admin_dto_1.UpdateInvestmentDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateInvestment", null);
__decorate([
    (0, common_1.Get)('bonds'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, admin_dto_1.ListQueryDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "bonds", null);
__decorate([
    (0, common_1.Get)('bonds/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "bond", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('bonds'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        admin_dto_1.CreateBondDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createBond", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Patch)('bonds/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, admin_dto_1.UpdateBondDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateBond", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('bonds/:id/investors'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "bondInvestors", null);
__decorate([
    (0, common_1.Get)('stocks'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, admin_dto_1.ListQueryDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "stocks", null);
__decorate([
    (0, common_1.Get)('stocks/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "stock", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Post)('stocks'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account,
        admin_dto_1.CreateStockDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createStock", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Patch)('stocks/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [schemas_1.Account, String, admin_dto_1.UpdateStockDto, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateStock", null);
__decorate([
    (0, roles_1.Roles)('ADMIN'),
    (0, common_1.Get)('audit-logs'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [admin_dto_1.ListQueryDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "audits", null);
exports.AdminController = AdminController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [admin_service_1.AdminService,
        wealth_service_1.WealthService,
        mfa_service_1.MfaService])
], AdminController);
//# sourceMappingURL=admin.controller.js.map