"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoginThrottle = void 0;
const common_1 = require("@nestjs/common");
const messages_1 = require("./messages");
class LoginThrottle {
    store;
    limit;
    windowMs;
    constructor(store, limit = 8, windowMs = 15 * 60 * 1000) {
        this.store = store;
        this.limit = limit;
        this.windowMs = windowMs;
    }
    async assertAllowed(key) {
        const entry = await this.store.current(key);
        if (entry && entry.resetAt > Date.now() && entry.count >= this.limit) {
            throw new common_1.HttpException(messages_1.SIGN_IN_LIMIT_MESSAGE, common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
    }
    async recordFailure(key) {
        await this.store.increment(key, this.windowMs);
    }
    async recordSuccess(key) {
        await this.store.clear(key);
    }
}
exports.LoginThrottle = LoginThrottle;
//# sourceMappingURL=login-throttle.js.map