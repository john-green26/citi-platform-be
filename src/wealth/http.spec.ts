import { UnprocessableEntityException } from '@nestjs/common';
import { clientIp, pageWindow, textField } from './http';

describe('request helpers', () => {
  const previous = process.env.TRUST_PROXY;

  afterEach(() => {
    if (previous === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = previous;
  });

  it('ignores a client-supplied forwarded address unless a proxy is trusted', () => {
    delete process.env.TRUST_PROXY;
    const request = {
      ip: '203.0.113.8',
      headers: { 'x-forwarded-for': '198.51.100.4' },
    };
    expect(clientIp(request)).toBe('203.0.113.8');
    process.env.TRUST_PROXY = 'true';
    expect(clientIp(request)).toBe('198.51.100.4');
  });

  it('accepts a short string filter and rejects objects or oversized text', () => {
    expect(textField('  DEP-1001 ', 40)).toBe('DEP-1001');
    expect(textField(undefined, 40)).toBeUndefined();
    expect(() => textField({ $gt: '' }, 40)).toThrow(
      UnprocessableEntityException,
    );
    expect(() => textField('x'.repeat(41), 40)).toThrow(
      UnprocessableEntityException,
    );
  });

  it('pages investment and ledger lists with a default of 100 and a cap of 500', () => {
    expect(
      pageWindow(undefined, undefined, undefined, {
        defaultLimit: 100,
        maxLimit: 500,
      }),
    ).toEqual({ page: 1, pageSize: 100, skip: 0 });
    expect(
      pageWindow('2', '50', undefined, { defaultLimit: 100, maxLimit: 500 }),
    ).toEqual({ page: 2, pageSize: 50, skip: 50 });
    expect(
      pageWindow(undefined, '50', '100', { defaultLimit: 100, maxLimit: 500 }),
    ).toEqual({ page: 3, pageSize: 50, skip: 100 });
    expect(
      pageWindow(undefined, '9000', undefined, {
        defaultLimit: 100,
        maxLimit: 500,
      }),
    ).toEqual({ page: 1, pageSize: 500, skip: 0 });
  });
});
