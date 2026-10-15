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
exports.DatabaseModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const legacy_transactions_1 = require("../wealth/legacy-transactions");
const migrate_money_1 = require("../wealth/migrate-money");
const mongo_1 = require("./mongo");
let StoredRecordMigration = class StoredRecordMigration {
    connection;
    constructor(connection) {
        this.connection = connection;
    }
    async onModuleInit() {
        await (0, migrate_money_1.migrateStoredMoney)(this.connection);
        await (0, legacy_transactions_1.backfillLegacyTransactions)(this.connection);
    }
};
StoredRecordMigration = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectConnection)()),
    __metadata("design:paramtypes", [mongoose_2.Connection])
], StoredRecordMigration);
let DatabaseModule = class DatabaseModule {
};
exports.DatabaseModule = DatabaseModule;
exports.DatabaseModule = DatabaseModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forRootAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: async (config) => ({
                    uri: await (0, mongo_1.ensureMongo)(config),
                    serverSelectionTimeoutMS: 8000,
                }),
            }),
        ],
        providers: [StoredRecordMigration],
    })
], DatabaseModule);
//# sourceMappingURL=database.module.js.map