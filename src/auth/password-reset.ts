import { createHash, randomBytes } from 'node:crypto';

export const PASSWORD_RESET_UNAVAILABLE =
  'Password reset email is not configured. No reset link was sent.';

export const PASSWORD_RESET_INVALID = 'This reset link is not valid.';
export const PASSWORD_RESET_SPENT =
  'This reset link has expired or was already used. Request a new one.';
export const PASSWORD_RESET_SEND_FAILED =
  'The reset email could not be sent. No reset link was created.';

export const DEFAULT_RESET_TTL_MINUTES = 30;

export function passwordResetRefusal(
  mailHost: string | undefined,
  mailFrom: string | undefined,
): string {
  const host = mailHost?.trim() ?? '';
  const from = mailFrom?.trim() ?? '';
  if (!host || !from) return PASSWORD_RESET_UNAVAILABLE;
  return 'A mail host is set, but this service has no mail transport. No reset link was sent.';
}

export function newResetToken(): string {
  return randomBytes(32).toString('hex');
}

/** Only the hash is stored, so a database read does not expose a usable link. */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function isResetTokenShape(token: unknown): token is string {
  return typeof token === 'string' && /^[0-9a-f]{64}$/.test(token);
}

export function resetTtlMs(raw: string | undefined): number {
  const minutes = Number(raw);
  const value =
    Number.isFinite(minutes) && minutes >= 5 && minutes <= 24 * 60
      ? minutes
      : DEFAULT_RESET_TTL_MINUTES;
  return value * 60 * 1000;
}

/** Where the emailed link points. APP_URL wins; otherwise the first CORS origin. */
export function resetLinkBase(
  appUrl: string | undefined,
  corsOrigin: string | undefined,
): string {
  const configured = appUrl?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const first = (corsOrigin ?? '')
    .split(',')
    .map((item) => item.trim())
    .find(Boolean);
  return (first || 'http://127.0.0.1:4317').replace(/\/+$/, '');
}

export function resetLink(base: string, token: string): string {
  return `${base}/reset-password?token=${encodeURIComponent(token)}`;
}

export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  const shown = local.slice(0, 2);
  return `${shown}${'•'.repeat(Math.max(2, local.length - shown.length))}@${domain}`;
}

export function resetEmail(input: { link: string; minutes: number }): {
  subject: string;
  text: string;
  html: string;
} {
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Sign-in reports what the browser should do next. */
export function mfaStatus(input: { enrolled: boolean; pending?: boolean }): {
  enrolled: boolean;
  enforced: boolean;
  available: boolean;
  pending: boolean;
  method: 'totp';
  reason: string;
} {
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
