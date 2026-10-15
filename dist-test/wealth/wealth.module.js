"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WealthModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const auth_module_1 = require("../auth/auth.module");
const admin_controller_1 = require("./admin.controller");
const admin_service_1 = require("./admin.service");
const kyc_controller_1 = require("./kyc.controller");
const kyc_service_1 = require("./kyc.service");
const schemas_1 = require("./schemas");
const wealth_controller_1 = require("./wealth.controller");
const wealth_service_1 = require("./wealth.service");
let WealthModule = class WealthModule {
};
exports.WealthModule = WealthModule;
exports.WealthModule = WealthModule = __decorate([
    (0, common_1.Module)({
        imports: [
            auth_module_1.AuthModule,
            mongoose_1.MongooseModule.forFeature([
                { name: schemas_1.Account.name, schema: schemas_1.AccountSchema },
                { name: schemas_1.Banking.name, schema: schemas_1.BankingSchema },
                { name: schemas_1.Investment.name, schema: schemas_1.InvestmentSchema },
                { name: schemas_1.Transaction.name, schema: schemas_1.TransactionSchema },
                { name: schemas_1.AccountDocumentRecord.name, schema: schemas_1.AccountDocumentSchema },
                { name: schemas_1.Notification.name, schema: schemas_1.NotificationSchema },
                { name: schemas_1.Bond.name, schema: schemas_1.BondSchema },
                { name: schemas_1.BondHolding.name, schema: schemas_1.BondHoldingSchema },
                { name: schemas_1.Stock.name, schema: schemas_1.StockSchema },
                { name: schemas_1.StockHolding.name, schema: schemas_1.StockHoldingSchema },
                { name: schemas_1.AuditLog.name, schema: schemas_1.AuditLogSchema },
                { name: schemas_1.KycDocument.name, schema: schemas_1.KycDocumentSchema },
            ]),
        ],
        controllers: [wealth_controller_1.WealthController, admin_controller_1.AdminController, kyc_controller_1.KycController],
        providers: [wealth_service_1.WealthService, admin_service_1.AdminService, kyc_service_1.KycService],
    })
], WealthModule);
//# sourceMappingURL=wealth.module.js.map