"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseCorsOrigins = parseCorsOrigins;
const LOCAL_ORIGINS = ['http://127.0.0.1:4317', 'http://localhost:4317'];
function parseCorsOrigins(raw) {
    const configured = raw
        ?.split(',')
        .map((item) => item.trim())
        .filter(Boolean) ?? [];
    const origins = configured.length > 0 ? configured : LOCAL_ORIGINS;
    if (origins.includes('*')) {
        throw new Error('CORS_ORIGIN must list explicit browser origins. A wildcard cannot be used with the session cookie.');
    }
    return origins;
}
//# sourceMappingURL=cors.js.map