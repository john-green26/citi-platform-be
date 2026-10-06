import { penceToPounds, poundsToPence } from './money';

describe('minor money units', () => {
  it('keeps each penny when a float is not exact in binary', () => {
    expect(poundsToPence(10.55)).toBe(1055);
    expect(poundsToPence(19.99)).toBe(1999);
    expect(poundsToPence(0.29)).toBe(29);
    expect(poundsToPence(1.15)).toBe(115);
    expect(poundsToPence(2.3)).toBe(230);
    expect(poundsToPence(0)).toBe(0);
    expect(poundsToPence(-10.55)).toBe(-1055);
  });

  it('returns the same pounds the API already exposes', () => {
    expect(penceToPounds(1055)).toBe(10.55);
    expect(penceToPounds(1999)).toBe(19.99);
    expect(penceToPounds(-1055)).toBe(-10.55);
    expect(penceToPounds(poundsToPence(1234.56))).toBe(1234.56);
  });
});
