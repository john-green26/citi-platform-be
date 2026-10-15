"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_RESET_TTL_MINUTES = exports.PASSWORD_RESET_SEND_FAILED = exports.PASSWORD_RESET_SPENT = exports.PASSWORD_RESET_INVALID = exports.PASSWORD_RESET_UNAVAILABLE = void 0;
exports.passwordResetRefusal = passwordResetRefusal;
exports.newResetToken = newResetToken;
exports.hashResetToken = hashResetToken;
exports.isResetTokenShape = isResetTokenShape;
exports.resetTtlMs = resetTtlMs;
exports.resetLinkBase = resetLinkBase;
exports.resetLink = resetLink;
exports.maskEmail = maskEmail;
exports.resetEmail = resetEmail;
exports.mfaStatus = mfaStatus;
const node_crypto_1 = require("node:crypto");
exports.PASSWORD_RESET_UNAVAILABLE = 'Password reset email is not configured. No reset link was sent.';
exports.PASSWORD_RESET_INVALID = 'This reset link is not valid.';
exports.PASSWORD_RESET_SPENT = 'This reset link has expired or was already used. Request a new one.';
exports.PASSWORD_RESET_SEND_FAILED = 'The reset email could not be sent. No reset link was created.';
exports.DEFAULT_RESET_TTL_MINUTES = 30;
function passwordResetRefusal(mailHost, mailFrom) {
    const host = mailHost?.trim() ?? '';
    const from = mailFrom?.trim() ?? '';
    if (!host || !from)
        return exports.PASSWORD_RESET_UNAVAILABLE;
    return 'A mail host is set, but this service has no mail transport. No reset link was sent.';
}
function newResetToken() {
    return (0, node_crypto_1.randomBytes)(32).toString('hex');
}
function hashResetToken(token) {
    return (0, node_crypto_1.createHash)('sha256').update(token).digest('hex');
}
function isResetTokenShape(token) {
    return typeof token === 'string' && /^[0-9a-f]{64}$/.test(token);
}
function resetTtlMs(raw) {
    const minutes = Number(raw);
    const value = Number.isFinite(minutes) && minutes >= 5 && minutes <= 24 * 60
        ? minutes
        : exports.DEFAULT_RESET_TTL_MINUTES;
    return value * 60 * 1000;
}
function resetLinkBase(appUrl, corsOrigin) {
    const configured = appUrl?.trim();
    if (configured)
        return configured.replace(/\/+$/, '');
    const first = (corsOrigin ?? '')
        .split(',')
        .map((item) => item.trim())
        .find(Boolean);
    return (first || 'http://127.0.0.1:4317').replace(/\/+$/, '');
}
function resetLink(base, token) {
    return `${base}/reset-password?token=${encodeURIComponent(token)}`;
}
function maskEmail(email) {
    const [local = '', domain = ''] = email.split('@');
    const shown = local.slice(0, 2);
    return `${shown}${'•'.repeat(Math.max(2, local.length - shown.length))}@${domain}`;
}
function resetEmail(input) {
    const subject = 'Reset your password';
    const text = [
        'Someone asked to reset the password for your account.',
        '',
        `Open this link to choose a new password. It works once and expires in ${input.minutes} minutes:`,
        input.link,
        '',
        'If you did not ask for this, you can ignore this email. Your password has not changed.',
    ].join('\n');
    const html = [
        '<p>Someone asked to reset the password for your account.</p>',
        `<p>Open this link to choose a new password. It works once and expires in ${input.minutes} minutes:</p>`,
        `<p><a href="${escapeHtml(input.link)}">${escapeHtml(input.link)}</a></p>`,
        '<p>If you did not ask for this, you can ignore this email. Your password has not changed.</p>',
    ].join('');
    return { subject, text, html };
}
function escapeHtml(value) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
function mfaStatus(input) {
    return {
        enrolled: input.enrolled,
        enforced: false,
        available: true,
        pending: Boolean(input.pending),
        method: 'totp',
        reason: input.enrolled
            ? 'Sign-in asks for a 6-digit code from your authenticator app.'
            : 'Add an authenticator app to ask for a 6-digit code at sign-in.',
    };
}
//# sourceMappingURL=password-reset.js.map