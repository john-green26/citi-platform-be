import { randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'citi_session';
export const ACCESS_COOKIE = 'citi_access';
/** Long enough that the browser keeps the password-page grant. */
const ACCESS_MAX_AGE_MS = 10 * 365 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_SESSION_EXPIRY_DAYS = 7;

function cookieSameSite(): 'lax' | 'strict' | 'none' {
  const raw = process.env.COOKIE_SAMESITE?.trim().toLowerCase();
  if (raw === 'strict' || raw === 'none') return raw;
  return 'lax';
}

function flag(name: string): boolean | undefined {
  const raw = process.env[name]?.trim().toLowerCase();
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return undefined;
}

function cookieSecure(): boolean {
  if (cookieSameSite() === 'none') return true;
  if (process.env.NODE_ENV === 'production') return true;
  if (flag('SESSION_COOKIE_SECURE') === true) return true;
  if (flag('SESSION_COOKIE_SECURE') === false) return false;
  return process.env.COOKIE_SECURE === 'true';
}

/** Days a server session stays valid. Unset or invalid values use 7. */
export function sessionExpiryMs(): number {
  const days = Number(process.env.SESSION_EXPIRY_DAYS);
  const value =
    Number.isFinite(days) && days >= 1 && days <= 30
      ? Math.floor(days)
      : DEFAULT_SESSION_EXPIRY_DAYS;
  return value * DAY_MS;
}

/**
 * Host-only cookie. No Domain attribute, so localhost and the deployed
 * host each keep their own session.
 */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: cookieSameSite(),
    secure: cookieSecure(),
    path: '/',
    maxAge: sessionExpiryMs(),
  };
}

/** Host-only grant that this browser may open the password page. Not a session. */
export function accessCookieOptions() {
  return {
    httpOnly: true,
    sameSite: cookieSameSite(),
    secure: cookieSecure(),
    path: '/',
    maxAge: ACCESS_MAX_AGE_MS,
  };
}

export function clearSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: cookieSameSite(),
    secure: cookieSecure(),
    path: '/',
  };
}

function readCookie(cookies: unknown, name: string): string | undefined {
  if (!cookies || typeof cookies !== 'object') return undefined;
  const value = (cookies as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : undefined;
}

export function readSessionCookie(cookies: unknown): string | undefined {
  return readCookie(cookies, SESSION_COOKIE);
}

export function readAccessCookie(cookies: unknown): string | undefined {
  return readCookie(cookies, ACCESS_COOKIE);
}

/** True when this browser holds an access grant issued by a valid link. */
export function accessCookieRecognized(cookies: unknown): boolean {
  const value = readAccessCookie(cookies);
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

export const SESSION_TTL_MS = DEFAULT_SESSION_EXPIRY_DAYS * DAY_MS;

/** A new server session. The cookie value is this token; the browser cannot mint one. */
export function newSessionRecord(accountId: string): {
  token: string;
  accountId: string;
  expiresAt: Date;
} {
  return {
    token: randomBytes(32).toString('hex'),
    accountId,
    expiresAt: new Date(Date.now() + sessionExpiryMs()),
  };
}
