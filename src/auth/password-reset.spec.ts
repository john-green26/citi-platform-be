import {
  hashResetToken,
  isResetTokenShape,
  maskEmail,
  mfaStatus,
  newResetToken,
  passwordResetRefusal,
  resetEmail,
  resetLink,
  resetLinkBase,
  resetTtlMs,
} from './password-reset';
import { readMailSettings } from './mail-settings';

describe('password reset delivery', () => {
  it('refuses to send a link when mail is not configured', () => {
    expect(passwordResetRefusal(undefined, undefined)).toMatch(
      /No reset link was sent/,
    );
    expect(passwordResetRefusal('smtp.example', '')).toMatch(
      /No reset link was sent/,
    );
    expect(readMailSettings(() => undefined)).toBeNull();
    expect(
      readMailSettings((key) => (key === 'MAIL_HOST' ? 'smtp.example' : '')),
    ).toBeNull();
  });

  it('reads SMTP settings with safe defaults', () => {
    const env: Record<string, string> = {
      MAIL_HOST: 'smtp.example',
      MAIL_FROM: 'desk@example.com',
    };
    expect(readMailSettings((key) => env[key])).toMatchObject({
      host: 'smtp.example',
      port: 587,
      secure: false,
      from: 'desk@example.com',
      rejectUnauthorized: true,
    });
    env.MAIL_PORT = '465';
    expect(readMailSettings((key) => env[key])?.secure).toBe(true);
    env.MAIL_SECURE = 'false';
    expect(readMailSettings((key) => env[key])?.secure).toBe(false);
  });

  it('stores only a hash of a single-use token', () => {
    const token = newResetToken();
    expect(isResetTokenShape(token)).toBe(true);
    expect(isResetTokenShape('short')).toBe(false);
    expect(hashResetToken(token)).not.toBe(token);
    expect(hashResetToken(token)).toBe(hashResetToken(token));
    expect(newResetToken()).not.toBe(token);
  });

  it('builds the link from APP_URL or the first CORS origin', () => {
    expect(resetLinkBase('https://portal.example/', undefined)).toBe(
      'https://portal.example',
    );
    expect(
      resetLinkBase(undefined, 'http://127.0.0.1:4317, http://localhost:4317'),
    ).toBe('http://127.0.0.1:4317');
    expect(resetLink('https://portal.example', 'abc')).toBe(
      'https://portal.example/reset-password?token=abc',
    );
    const mail = resetEmail({
      link: 'https://x/reset-password?token=1',
      minutes: 30,
    });
    expect(mail.text).toContain('https://x/reset-password?token=1');
    expect(mail.text).toContain('30 minutes');
    expect(mail.html).toContain('href="https://x/reset-password?token=1"');
  });

  it('bounds the token lifetime and masks the address', () => {
    expect(resetTtlMs(undefined)).toBe(30 * 60 * 1000);
    expect(resetTtlMs('1')).toBe(30 * 60 * 1000);
    expect(resetTtlMs('60')).toBe(60 * 60 * 1000);
    expect(maskEmail('ada@example.com')).toBe('ad••@example.com');
  });

  it('reports TOTP as available and does not claim enrolment', () => {
    expect(mfaStatus({ enrolled: false })).toMatchObject({
      enrolled: false,
      enforced: false,
      available: true,
      method: 'totp',
    });
    expect(mfaStatus({ enrolled: true }).enrolled).toBe(true);
  });
});
