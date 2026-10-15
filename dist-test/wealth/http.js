"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clientIp = clientIp;
exports.textField = textField;
exports.parseDay = parseDay;
exports.pageWindow = pageWindow;
exports.conflictFromDuplicate = conflictFromDuplicate;
const common_1 = require("@nestjs/common");
function clientIp(request) {
    if (process.env.TRUST_PROXY === 'true') {
        const forwarded = request.headers['x-forwarded-for'];
        const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
        if (value?.trim())
            return value.split(',')[0].trim().slice(0, 80);
    }
    return (request.ip ?? '').slice(0, 80);
}
function textField(value, max) {
    if (value == null || value === '')
        return undefined;
    if (typeof value !== 'string') {
        throw new common_1.UnprocessableEntityException('Check the filters and try again.');
    }
    const trimmed = value.trim();
    if (!trimmed)
        return undefined;
    if (trimmed.length > max) {
        throw new common_1.UnprocessableEntityException('That filter is too long.');
    }
    return trimmed;
}
function parseDay(value, label) {
    if (!value?.trim())
        return '';
    const trimmed = value.trim();
    const time = Date.parse(`${trimmed}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || !Number.isFinite(time)) {
        throw new common_1.UnprocessableEntityException(`Enter ${label} as YYYY-MM-DD.`);
    }
    return trimmed;
}
function pageWindow(page, limit, skip, options) {
    const parsedLimit = Number(limit);
    const pageSize = Math.min(options.maxLimit, Math.max(1, Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.floor(parsedLimit)
        : options.defaultLimit));
    const parsedPage = Number(page);
    const current = Math.min(10_000, Math.max(1, Number.isFinite(parsedPage) && parsedPage > 0
        ? Math.floor(parsedPage)
        : 1));
    const parsedSkip = skip === undefined || skip === '' ? undefined : Number(skip);
    const useSkip = parsedSkip !== undefined && Number.isFinite(parsedSkip) && parsedSkip >= 0;
    const offset = useSkip
        ? Math.min(1_000_000, Math.floor(parsedSkip))
        : (current - 1) * pageSize;
    return {
        page: useSkip ? Math.floor(offset / pageSize) + 1 : current,
        pageSize,
        skip: offset,
    };
}
function conflictFromDuplicate(error, message) {
    if (typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000) {
        throw new common_1.ConflictException(message);
    }
    throw error;
}
//# sourceMappingURL=http.js.map