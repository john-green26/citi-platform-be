"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMAIL_CHANGE_TAKEN = exports.EMAIL_CHANGE_SPENT = exports.EMAIL_CHANGE_INVALID = exports.EMAIL_CHANGE_SEND_FAILED = exports.EMAIL_CHANGE_UNAVAILABLE = void 0;
exports.emailChangeLink = emailChangeLink;
exports.emailChangeMessage = emailChangeMessage;
exports.EMAIL_CHANGE_UNAVAILABLE = 'Email could not be changed because mail is not configured. Your login email was not changed.';
exports.EMAIL_CHANGE_SEND_FAILED = 'The verification email could not be sent. Your login email was not changed.';
exports.EMAIL_CHANGE_INVALID = 'This verification link is not valid.';
exports.EMAIL_CHANGE_SPENT = 'This verification link has expired or was already used. Request a new one.';
exports.EMAIL_CHANGE_TAKEN = 'An account with that email already exists.';
function emailChangeLink(base, token) {
    return `${base}/verify-email?token=${encodeURIComponent(token)}`;
}
function emailChangeMessage(input) {
    const subject = 'Confirm your new email address';
    const text = [
        `Confirm ${input.pendingEmail} as the login email for your account.`,
        '',
        `Your current login email stays the same until you open this link. It works once and expires in ${input.minutes} minutes:`,
        input.link,
        '',
        'If you did not ask for this, you can ignore the message.',
    ].join('\n');
    const html = [
        `<p>Confirm <strong>${escapeHtml(input.pendingEmail)}</strong> as the login email for your account.</p>`,
        `<p>Your current login email stays the same until you open this link. It works once and expires in ${input.minutes} minutes.</p>`,
        `<p><a href="${escapeHtml(input.link)}">${escapeHtml(input.link)}</a></p>`,
        '<p>If you did not ask for this, you can ignore the message.</p>',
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
//# sourceMappingURL=email-change.js.map