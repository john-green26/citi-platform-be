import {
  accessCookieOptions,
  accessCookieRecognized,
  newSessionRecord,
  sessionCookieOptions,
  sessionExpiryMs,
} from './session-cookie';

describe('session cookie', () => {
  const previous = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
    COOKIE_SAMESITE: process.env.COOKIE_SAMESITE,
    SESSION_COOKIE_SECURE: process.env.SESSION_COOKIE_SECURE,
    SESSION_EXPIRY_DAYS: process.env.SESSION_EXPIRY_DAYS,
  };

  afterEach(() => {
    restore('NODE_ENV', previous.NODE_ENV);
    restore('COOKIE_SECURE', previous.COOKIE_SECURE);
    restore('COOKIE_SAMESITE', previous.COOKIE_SAMESITE);
    restore('SESSION_COOKIE_SECURE', previous.SESSION_COOKIE_SECURE);
    restore('SESSION_EXPIRY_DAYS', previous.SESSION_EXPIRY_DAYS);
  });

  it('stays usable on local http and becomes secure in production', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.COOKIE_SECURE;
    delete process.env.COOKIE_SAMESITE;
    delete process.env.SESSION_COOKIE_SECURE;
    expect(sessionCookieOptions()).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
    });

    process.env.NODE_ENV = 'production';
    expect(sessionCookieOptions().secure).toBe(true);
  });

  it('forces a secure cookie when the browser client is cross-site', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.COOKIE_SECURE;
    process.env.SESSION_COOKIE_SECURE = 'false';
    process.env.COOKIE_SAMESITE = 'none';
    expect(sessionCookieOptions()).toMatchObject({
      sameSite: 'none',
      secure: true,
    });
    expect(sessionCookieOptions()).not.toHaveProperty('domain');
    const access = accessCookieOptions();
    expect(access).toMatchObject({ httpOnly: true, secure: true });
    expect(access).not.toHaveProperty('domain');
    expect(access.maxAge).toBeGreaterThan(5 * 365 * 24 * 60 * 60 * 1000);
    expect(accessCookieRecognized({ citi_access: 'ab'.repeat(32) })).toBe(true);
    expect(accessCookieRecognized({})).toBe(false);
    expect(accessCookieRecognized({ citi_access: 'nope' })).toBe(false);
  });

  it('stays host-only and can be forced secure outside production', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.COOKIE_SECURE;
    delete process.env.COOKIE_SAMESITE;
    process.env.SESSION_COOKIE_SECURE = 'true';
    expect(sessionCookieOptions()).toMatchObject({
      httpOnly: true,
      secure: true,
    });
    expect(sessionCookieOptions()).not.toHaveProperty('domain');

    process.env.SESSION_COOKIE_SECURE = 'false';
    expect(sessionCookieOptions().secure).toBe(false);

    process.env.NODE_ENV = 'production';
    expect(sessionCookieOptions().secure).toBe(true);
  });

  it('keeps the server session for SESSION_EXPIRY_DAYS, defaulting to 7', () => {
    delete process.env.SESSION_EXPIRY_DAYS;
    expect(sessionExpiryMs()).toBe(7 * 24 * 60 * 60 * 1000);
    process.env.SESSION_EXPIRY_DAYS = '9';
    expect(sessionExpiryMs()).toBe(9 * 24 * 60 * 60 * 1000);
    expect(sessionCookieOptions().maxAge).toBe(sessionExpiryMs());
    const record = newSessionRecord('10020030');
    expect(record.token).toMatch(/^[0-9a-f]{64}$/);
    expect(record.accountId).toBe('10020030');
    expect(record.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + 8 * 24 * 60 * 60 * 1000,
    );
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
