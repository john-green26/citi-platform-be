import { inferLegacyTransaction } from './legacy-transactions';

describe('legacy transaction inference', () => {
  it('types a product transfer so a reversal can find the holding', () => {
    expect(
      inferLegacyTransaction({
        type: '',
        title: 'Transfer to Trading account',
        investment: 'Trading account',
      }),
    ).toEqual({
      type: 'INVESTMENT_PURCHASE',
      relatedInvestmentId: 'trading',
    });
    expect(
      inferLegacyTransaction({
        title: 'Transfer from Bond investments',
        investment: 'Bond investments',
      }),
    ).toEqual({
      type: 'INVESTMENT_SALE',
      relatedInvestmentId: 'bonds',
    });
  });

  it('types a unique custom holding and leaves an ambiguous title alone', () => {
    expect(
      inferLegacyTransaction({
        title: 'Transfer to Private note',
        investment: 'Private note',
        holdings: [{ key: 'inv-1', name: 'Private note' }],
      }),
    ).toEqual({
      type: 'INVESTMENT_PURCHASE',
      relatedInvestmentId: 'inv-1',
    });
    expect(
      inferLegacyTransaction({
        title: 'Transfer to Private note',
        investment: 'Private note',
        holdings: [
          { key: 'inv-1', name: 'Private note' },
          { key: 'inv-2', name: 'Private note' },
        ],
      }),
    ).toBeNull();
    expect(
      inferLegacyTransaction({
        title: 'Payment received',
        investment: 'Trading account',
        deposit: true,
      } as { title: string; investment: string }),
    ).toBeNull();
    expect(
      inferLegacyTransaction({
        title: 'Transfer to Trading account',
        investment: 'Bond investments',
      }),
    ).toBeNull();
  });

  it('types only the exact deposit and withdrawal titles', () => {
    expect(inferLegacyTransaction({ title: 'Deposit' })).toEqual({
      type: 'DEPOSIT',
    });
    expect(inferLegacyTransaction({ title: 'Withdrawal' })).toEqual({
      type: 'WITHDRAWAL',
    });
    expect(
      inferLegacyTransaction({ type: 'DEPOSIT', title: 'Deposit' }),
    ).toBeNull();
  });
});
