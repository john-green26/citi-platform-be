/** Sign-in and credential routes. These share a tighter per-address limit. */
export function isTightAuth(method: string, path: string): boolean {
  if (method !== 'POST') return false;
  if (
    path === '/api/auth/login' ||
    path === '/api/auth/login/mfa' ||
    path === '/api/auth/forgot-password' ||
    path === '/api/auth/reset-password' ||
    path === '/api/auth/magic/consume' ||
    path === '/api/auth/magic/request' ||
    path === '/api/auth/mfa/verify' ||
    path === '/api/auth/mfa/disable' ||
    path === '/api/security/password'
  ) {
    return true;
  }
  return /^\/api\/admins\/[^/]+\/password$/.test(path);
}
