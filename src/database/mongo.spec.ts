import { supportsTransactions } from './mongo';

describe('transaction support', () => {
  it('accepts a replica set or a mongos and rejects a standalone', () => {
    expect(supportsTransactions({ setName: 'rs0' })).toBe(true);
    expect(supportsTransactions({ msg: 'isdbgrid' })).toBe(true);
    expect(supportsTransactions({})).toBe(false);
    expect(supportsTransactions({ setName: '' })).toBe(false);
  });
});
