import { createHash } from 'node:crypto';
import {
  hashMagicToken,
  magicLinkUrl,
  newMagicToken,
  normalizeMagicToken,
  redactSecrets,
} from './magic-link';

describe('magic link tokens', () => {
  const previous = {
    APP_URL: process.env.APP_URL,
    CORS_ORIGIN: process.env.CORS_ORIGIN,
  };

  afterEach(() => {
    restore('APP_URL', previous.APP_URL);
    restore('CORS_ORIGIN', previous.CORS_ORIGIN);
  });

  it('uses 32 random bytes and stores only a sha256 hash', () => {
    const token = newMagicToken();
    expect(Buffer.from(token, 'hex')).toHaveLength(32);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    const hash = hashMagicToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(token);
    expect(hash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(hashMagicToken(token.toUpperCase())).toBe(hash);
    expect(normalizeMagicToken(`  ${token.toUpperCase()}  `)).toBe(token);
    expect(normalizeMagicToken('short')).toBeUndefined();
    expect(normalizeMagicToken(token + token)).toBeUndefined();
  });

  it('builds the access url from APP_URL, then the first CORS origin', () => {
    const token = 'ab'.repeat(32);
    delete process.env.APP_URL;
    delete process.env.CORS_ORIGIN;
    expect(magicLinkUrl(token)).toBe('http://127.0.0.1:4317/fsb/' + token);

    process.env.CORS_ORIGIN = 'http://127.0.0.1:4317, http://localhost:4317';
    expect(magicLinkUrl(token)).toBe('http://127.0.0.1:4317/fsb/' + token);

    process.env.APP_URL = 'https://portal.example.test/';
    expect(magicLinkUrl(token)).toBe(
      'https://portal.example.test/fsb/' + token,
    );
  });

  it('redacts the raw token from a log line', () => {
    const token = newMagicToken();
    const url = magicLinkUrl(token, 'https://portal.example.test');
    expect(redactSecrets(`failed ${url}`, [token, url])).toBe(
      'failed [redacted]',
    );
    expect(redactSecrets(`failed ${url}`, [token, url])).not.toContain(token);
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
