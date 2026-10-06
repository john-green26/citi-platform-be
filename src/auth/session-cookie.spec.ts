import { sessionCookieOptions } from './session-cookie';

describe('session cookie', () => {
  const previous = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
    COOKIE_SAMESITE: process.env.COOKIE_SAMESITE,
  };

  afterEach(() => {
    restore('NODE_ENV', previous.NODE_ENV);
    restore('COOKIE_SECURE', previous.COOKIE_SECURE);
    restore('COOKIE_SAMESITE', previous.COOKIE_SAMESITE);
  });

  it('stays usable on local http and becomes secure in production', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.COOKIE_SECURE;
    delete process.env.COOKIE_SAMESITE;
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
    process.env.COOKIE_SAMESITE = 'none';
    expect(sessionCookieOptions()).toMatchObject({
      sameSite: 'none',
      secure: true,
    });
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
