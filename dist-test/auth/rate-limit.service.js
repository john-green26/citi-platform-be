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
exports.RateLimitService = void 0;
exports.generalRateLimit = generalRateLimit;
exports.authRateLimit = authRateLimit;
exports.rateLimitWindowMs = rateLimitWindowMs;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const schemas_1 = require("../wealth/schemas");
const messages_1 = require("./messages");
const WINDOW_MS = 15 * 60 * 1000;
function positiveInt(raw, fallback) {
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0)
        return fallback;
    return Math.floor(value);
}
function generalRateLimit() {
    return positiveInt(process.env.RATE_LIMIT_GENERAL, 1500);
}
function authRateLimit() {
    return positiveInt(process.env.RATE_LIMIT_AUTH, 120);
}
function rateLimitWindowMs() {
    return positiveInt(process.env.RATE_LIMIT_WINDOW_MS, WINDOW_MS);
}
let RateLimitService = class RateLimitService {
    counters;
    constructor(counters) {
        this.counters = counters;
    }
    async current(key) {
        const doc = await this.counters
            .findOne({ key, resetAt: { $gt: new Date() } })
            .lean();
        if (!doc)
            return null;
        return { count: doc.count, resetAt: new Date(doc.resetAt).getTime() };
    }
    async increment(key, windowMs) {
        const now = new Date();
        const resetAt = new Date(now.getTime() + windowMs);
        for (let attempt = 0; attempt < 3; attempt += 1) {
            try {
                const doc = await this.counters.findOneAndUpdate({ key }, [
                    {
                        $set: {
                            key,
                            count: {
                                $cond: [
                                    { $gt: [{ $ifNull: ['$resetAt', new Date(0)] }, now] },
                                    { $add: [{ $ifNull: ['$count', 0] }, 1] },
                                    1,
                                ],
                            },
                            resetAt: {
                                $cond: [
                                    { $gt: [{ $ifNull: ['$resetAt', new Date(0)] }, now] },
                                    '$resetAt',
                                    resetAt,
                                ],
                            },
                        },
                    },
                ], {
                    upsert: true,
                    returnDocument: 'after',
                    updatePipeline: true,
                });
                if (!doc)
                    continue;
                return { count: doc.count, resetAt: new Date(doc.resetAt).getTime() };
            }
            catch (error) {
                if (!isDuplicateKey(error) || attempt === 2)
                    throw error;
            }
        }
        throw new Error('Could not update the rate limit counter.');
    }
    async clear(key) {
        await this.counters.deleteOne({ key });
    }
    async consume(key, limit, windowMs, message = messages_1.RATE_LIMIT_MESSAGE) {
        const entry = await this.increment(key, windowMs);
        if (entry.count > limit) {
            throw new common_1.HttpException(message, common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
    }
};
exports.RateLimitService = RateLimitService;
exports.RateLimitService = RateLimitService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(schemas_1.RateLimitCounter.name)),
    __metadata("design:paramtypes", [mongoose_2.Model])
], RateLimitService);
function isDuplicateKey(error) {
    return (typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000);
}
//# sourceMappingURL=rate-limit.service.js.map