import {
  base32Decode,
  base32Encode,
  hotp,
  otpauthUri,
  totp,
  totpStep,
  verifyTotp,
} from './totp';

// RFC 6238 appendix B uses the ASCII seed "12345678901234567890" for SHA-1.
const RFC_SEED = Buffer.from('12345678901234567890', 'ascii');
const RFC_SECRET = base32Encode(RFC_SEED);

describe('totp', () => {
  it('round-trips base32', () => {
    expect(RFC_SECRET).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(base32Decode(RFC_SECRET)).toEqual(RFC_SEED);
    expect(base32Decode('gezd gnbv-gy3t qojq gezd gnbv gy3t qojq')).toEqual(
      RFC_SEED,
    );
  });

  it('matches the RFC 6238 SHA-1 vectors', () => {
    const vectors: [number, string][] = [
      [59, '287082'],
      [1111111109, '081804'],
      [1111111111, '050471'],
      [1234567890, '005924'],
      [2000000000, '279037'],
      [20000000000, '353130'],
    ];
    for (const [seconds, expected] of vectors) {
      expect(totp(RFC_SECRET, totpStep(seconds * 1000))).toBe(expected);
    }
    expect(hotp(RFC_SEED, 1)).toBe('287082');
  });

  it('accepts one step of drift and refuses a replayed step', () => {
    const now = 1111111111 * 1000;
    const step = totpStep(now);
    expect(verifyTotp(RFC_SECRET, '050471', { nowMs: now })).toBe(step);
    expect(verifyTotp(RFC_SECRET, '081804', { nowMs: now })).toBe(step - 1);
    expect(
      verifyTotp(RFC_SECRET, '050471', { nowMs: now, afterStep: step }),
    ).toBeNull();
    expect(verifyTotp(RFC_SECRET, '000000', { nowMs: now })).toBeNull();
    expect(verifyTotp(RFC_SECRET, '05047', { nowMs: now })).toBeNull();
    expect(verifyTotp(RFC_SECRET, '287082', { nowMs: now })).toBeNull();
  });

  it('builds an otpauth uri that authenticator apps read', () => {
    const uri = otpauthUri({
      issuer: 'Citi Prime Brokerage',
      account: 'ada@example.com',
      secret: RFC_SECRET,
    });
    expect(
      uri.startsWith('otpauth://totp/Citi%20Prime%20Brokerage%3Aada'),
    ).toBe(true);
    expect(uri).toContain(`secret=${RFC_SECRET}`);
    expect(uri).toContain('digits=6');
    expect(uri).toContain('period=30');
  });
});
