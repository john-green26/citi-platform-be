import { parseCorsOrigins } from './cors';

describe('CORS origins', () => {
  it('uses the local web origins when none are configured', () => {
    expect(parseCorsOrigins(undefined)).toEqual([
      'http://127.0.0.1:4317',
      'http://localhost:4317',
    ]);
    expect(parseCorsOrigins('')).toEqual([
      'http://127.0.0.1:4317',
      'http://localhost:4317',
    ]);
  });

  it('rejects a wildcard because the session cookie allows credentials', () => {
    expect(() => parseCorsOrigins('*')).toThrow(/wildcard/i);
    expect(() => parseCorsOrigins('http://app.example, *')).toThrow(
      /wildcard/i,
    );
  });

  it('keeps an explicit list', () => {
    expect(
      parseCorsOrigins(' https://app.example ,https://admin.example '),
    ).toEqual(['https://app.example', 'https://admin.example']);
  });
});
