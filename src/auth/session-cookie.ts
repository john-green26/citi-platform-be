export const SESSION_COOKIE = 'citi_session';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function cookieSameSite(): 'lax' | 'strict' | 'none' {
  const raw = process.env.COOKIE_SAMESITE?.trim().toLowerCase();
  if (raw === 'strict' || raw === 'none') return raw;
  return 'lax';
}

function cookieSecure(): boolean {
  if (cookieSameSite() === 'none') return true;
  return (
    process.env.COOKIE_SECURE === 'true' ||
    process.env.NODE_ENV === 'production'
  );
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: cookieSameSite(),
    secure: cookieSecure(),
    path: '/',
    maxAge: WEEK_MS,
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

export function readSessionCookie(cookies: unknown): string | undefined {
  if (!cookies || typeof cookies !== 'object') return undefined;
  const value = (cookies as Record<string, unknown>)[SESSION_COOKIE];
  return typeof value === 'string' ? value : undefined;
}

export const SESSION_TTL_MS = WEEK_MS;
