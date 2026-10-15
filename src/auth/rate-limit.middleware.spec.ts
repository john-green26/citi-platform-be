import { isTightAuth } from './tight-auth';

describe('auth rate limit paths', () => {
  it('limits magic-link consume and request with the other sign-in routes', () => {
    expect(isTightAuth('POST', '/api/auth/magic/consume')).toBe(true);
    expect(isTightAuth('POST', '/api/auth/magic/request')).toBe(true);
    expect(isTightAuth('POST', '/api/auth/login')).toBe(true);
    expect(isTightAuth('GET', '/api/auth/magic/consume')).toBe(false);
    expect(isTightAuth('POST', '/api/auth/logout')).toBe(false);
  });
});
