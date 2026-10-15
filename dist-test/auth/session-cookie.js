"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SESSION_TTL_MS = exports.SESSION_COOKIE = void 0;
exports.sessionCookieOptions = sessionCookieOptions;
exports.clearSessionCookieOptions = clearSessionCookieOptions;
exports.readSessionCookie = readSessionCookie;
exports.SESSION_COOKIE = 'citi_session';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
function cookieSameSite() {
    const raw = process.env.COOKIE_SAMESITE?.trim().toLowerCase();
    if (raw === 'strict' || raw === 'none')
        return raw;
    return 'lax';
}
function cookieSecure() {
    if (cookieSameSite() === 'none')
        return true;
    return (process.env.COOKIE_SECURE === 'true' ||
        process.env.NODE_ENV === 'production');
}
function sessionCookieOptions() {
    return {
        httpOnly: true,
        sameSite: cookieSameSite(),
        secure: cookieSecure(),
        path: '/',
        maxAge: WEEK_MS,
    };
}
function clearSessionCookieOptions() {
    return {
        httpOnly: true,
        sameSite: cookieSameSite(),
        secure: cookieSecure(),
        path: '/',
    };
}
function readSessionCookie(cookies) {
    if (!cookies || typeof cookies !== 'object')
        return undefined;
    const value = cookies[exports.SESSION_COOKIE];
    return typeof value === 'string' ? value : undefined;
}
exports.SESSION_TTL_MS = WEEK_MS;
//# sourceMappingURL=session-cookie.js.map