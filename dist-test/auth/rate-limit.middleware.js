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
Object.defineProperty(exports, "__esModule", { value: true });
exports.RateLimitMiddleware = void 0;
const common_1 = require("@nestjs/common");
const http_1 = require("../wealth/http");
const messages_1 = require("./messages");
const rate_limit_service_1 = require("./rate-limit.service");
let RateLimitMiddleware = class RateLimitMiddleware {
    rates;
    constructor(rates) {
        this.rates = rates;
    }
    async use(request, response, next) {
        try {
            const ip = (0, http_1.clientIp)(request) || 'unknown';
            const windowMs = (0, rate_limit_service_1.rateLimitWindowMs)();
            await this.rates.consume(`ip:${ip}`, (0, rate_limit_service_1.generalRateLimit)(), windowMs, messages_1.RATE_LIMIT_MESSAGE);
            if (isTightAuth(request.method, requestPath(request))) {
                await this.rates.consume(`auth:${ip}`, (0, rate_limit_service_1.authRateLimit)(), windowMs, messages_1.RATE_LIMIT_MESSAGE);
            }
            next();
        }
        catch (error) {
            if (statusOf(error) === 429) {
                response.status(429).json({
                    statusCode: 429,
                    message: messageOf(error),
                });
                return;
            }
            next(error);
        }
    }
};
exports.RateLimitMiddleware = RateLimitMiddleware;
exports.RateLimitMiddleware = RateLimitMiddleware = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [rate_limit_service_1.RateLimitService])
], RateLimitMiddleware);
function statusOf(error) {
    return error instanceof common_1.HttpException ? error.getStatus() : 500;
}
function messageOf(error) {
    if (!(error instanceof common_1.HttpException))
        return messages_1.RATE_LIMIT_MESSAGE;
    const body = error.getResponse();
    if (typeof body === 'string')
        return body;
    if (body &&
        typeof body === 'object' &&
        'message' in body &&
        typeof body.message === 'string') {
        return body.message;
    }
    return messages_1.RATE_LIMIT_MESSAGE;
}
function requestPath(request) {
    const raw = request.originalUrl || request.path || '';
    return raw.split('?')[0];
}
function isTightAuth(method, path) {
    if (method !== 'POST')
        return false;
    if (path === '/api/auth/login' ||
        path === '/api/auth/login/mfa' ||
        path === '/api/auth/forgot-password' ||
        path === '/api/auth/reset-password' ||
        path === '/api/auth/mfa/verify' ||
        path === '/api/auth/mfa/disable' ||
        path === '/api/security/password') {
        return true;
    }
    return /^\/api\/admins\/[^/]+\/password$/.test(path);
}
//# sourceMappingURL=rate-limit.middleware.js.map