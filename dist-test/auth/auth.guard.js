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
exports.AuthGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const schemas_1 = require("../wealth/schemas");
const messages_1 = require("./messages");
const public_decorator_1 = require("./public.decorator");
const roles_1 = require("./roles");
const session_cookie_1 = require("./session-cookie");
let AuthGuard = class AuthGuard {
    reflector;
    sessions;
    accounts;
    constructor(reflector, sessions, accounts) {
        this.reflector = reflector;
        this.sessions = sessions;
        this.accounts = accounts;
    }
    async canActivate(context) {
        const isPublic = this.reflector.getAllAndOverride(public_decorator_1.IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (isPublic)
            return true;
        const request = context
            .switchToHttp()
            .getRequest();
        const token = (0, session_cookie_1.readSessionCookie)(request.cookies);
        if (!token || typeof token !== 'string')
            throw new common_1.UnauthorizedException();
        const session = await this.sessions
            .findOne({ token, expiresAt: { $gt: new Date() } })
            .lean();
        if (!session)
            throw new common_1.UnauthorizedException();
        const account = await this.accounts
            .findOne({ accountId: session.accountId })
            .lean();
        if (!account || account.status !== 'Active') {
            throw new common_1.UnauthorizedException({
                statusCode: 401,
                message: messages_1.INACTIVE_ACCOUNT_MESSAGE,
            });
        }
        if (session.revokedAt)
            throw new common_1.UnauthorizedException();
        request.user = account;
        const required = this.reflector.getAllAndOverride(roles_1.ROLES_KEY, [context.getHandler(), context.getClass()]);
        if (required &&
            required.length > 0 &&
            !required.includes((0, roles_1.roleOf)(account))) {
            throw new common_1.ForbiddenException('You do not have access to this action.');
        }
        return true;
    }
};
exports.AuthGuard = AuthGuard;
exports.AuthGuard = AuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, mongoose_1.InjectModel)(schemas_1.Session.name)),
    __param(2, (0, mongoose_1.InjectModel)(schemas_1.Account.name)),
    __metadata("design:paramtypes", [core_1.Reflector,
        mongoose_2.Model,
        mongoose_2.Model])
], AuthGuard);
//# sourceMappingURL=auth.guard.js.map