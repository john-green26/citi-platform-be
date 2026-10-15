import { createHash, randomBytes } from 'node:crypto';
import { resetLinkBase } from './password-reset';

export const MAGIC_LINK_UNUSABLE =
  'This sign-in link is no longer valid. Ask for a new one.';

/** 32 cryptographically random bytes, hex-encoded so the path needs no escaping. */
export function newMagicToken(): string {
  return randomBytes(32).toString('hex');
}

/** Only the hash is stored. A database read cannot rebuild the emailed link. */
export function hashMagicToken(token: string): string {
  return createHash('sha256').update(token.trim().toLowerCase()).digest('hex');
}

export function normalizeMagicToken(token: unknown): string | undefined {
  if (typeof token !== 'string') return undefined;
  const value = token.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(value)) return undefined;
  return value;
}

/**
 * Same public origin as password-reset and welcome links: APP_URL, otherwise
 * the first CORS origin, otherwise http://127.0.0.1:4317.
 */
export function magicLinkUrl(
  token: string,
  appUrl: string | undefined = process.env.APP_URL,
  corsOrigin: string | undefined = process.env.CORS_ORIGIN,
): string {
  return `${resetLinkBase(appUrl, corsOrigin)}/fsb/${token}`;
}

export function redactSecrets(detail: string, secrets: string[]): string {
  const ordered = secrets
    .filter((secret) => secret.length > 0)
    .sort((left, right) => right.length - left.length);
  return ordered.reduce(
    (text, secret) => text.split(secret).join('[redacted]'),
    detail,
  );
}
