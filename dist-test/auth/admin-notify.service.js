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
exports.AdminNotifyService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const schemas_1 = require("../wealth/schemas");
let AdminNotifyService = class AdminNotifyService {
    accounts;
    notifications;
    constructor(accounts, notifications) {
        this.accounts = accounts;
        this.notifications = notifications;
    }
    async notify(input) {
        try {
            const admins = await this.accounts
                .find({ role: 'ADMIN', status: 'Active' })
                .select('accountId')
                .lean();
            if (admins.length === 0)
                return;
            await this.notifications.insertMany(admins.map((admin) => ({
                accountId: admin.accountId,
                key: input.key,
                title: input.title,
                body: input.body,
                read: false,
                href: input.href ?? '/admin',
            })), { ordered: false });
        }
        catch (error) {
            if (isDuplicate(error))
                return;
            console.error('Admin notification was not stored.');
        }
    }
};
exports.AdminNotifyService = AdminNotifyService;
exports.AdminNotifyService = AdminNotifyService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __param(1, (0, mongoose_1.InjectModel)(schemas_1.Notification.name)),
    __metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model])
], AdminNotifyService);
function isDuplicate(error) {
    if (!error || typeof error !== 'object')
        return false;
    if ('code' in error && error.code === 11000) {
        return true;
    }
    const writeErrors = 'writeErrors' in error
        ? error.writeErrors
        : undefined;
    return (Array.isArray(writeErrors) &&
        writeErrors.length > 0 &&
        writeErrors.every((item) => item.code === 11000));
}
//# sourceMappingURL=admin-notify.service.js.map