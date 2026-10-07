import {
  buildAllocation,
  buildPerformance,
  holdingWeights,
  summarise,
  withHoldings,
} from './figures';

describe('account figures', () => {
  it('starts a new account at zero with no holdings', () => {
    expect(summarise(0, [])).toEqual({
      availableCash: 0,
      activelyInvested: 0,
      growthToDate: 0,
      projectedReturns: 0,
      currentBalance: 0,
    });
    expect(buildAllocation(0, [])).toEqual([]);
    expect(buildPerformance([])).toEqual({ '1M': [], '6M': [], YTD: [] });
  });

  it('adds cash and a recorded holding into the balance', () => {
    const summary = summarise(100, [{ currentValue: 40, profit: 0 }]);
    expect(summary.availableCash).toBe(100);
    expect(summary.activelyInvested).toBe(40);
    const withBond = summarise(
      100,
      withHoldings([{ currentValue: 40, profit: 0 }], [{ amount: 25 }]),
    );
    expect(withBond.activelyInvested).toBe(65);
    expect(withBond.currentBalance).toBe(165);
    expect(summary.currentBalance).toBe(140);
    expect(summary.projectedReturns).toBe(0);

    const allocation = buildAllocation(100, [
      {
        key: 'trading',
        currentValue: 40,
        profit: 0,
        profitLabel: 'Recorded change',
      },
    ]);
    expect(allocation.map((slice) => slice.key)).toEqual(['trading', 'cash']);
    expect(allocation[0]?.share).toBeCloseTo(28.57, 1);
  });

  it('aggregates bond holdings and keeps cash out of the invested weight', () => {
    const allocation = buildAllocation(100, [
      {
        key: 'bond-1',
        name: 'Bond',
        category: 'Bond',
        currentValue: 100,
        profit: 0,
        profitLabel: 'Capital appreciation',
      },
      {
        key: 'bond-2',
        name: 'Test Bond',
        category: 'Bond',
        currentValue: 100,
        profit: 0,
        profitLabel: 'Capital appreciation',
      },
    ]);
    expect(allocation.map((slice) => slice.label)).toEqual(['Bonds', 'Cash']);
    expect(allocation[0]?.value).toBe(200);
    expect(allocation[0]?.share).toBeCloseTo(66.67, 1);
    expect(allocation.some((slice) => slice.label === 'Trading')).toBe(false);

    const weights = holdingWeights(100, 200, 300);
    expect(weights.investedWeight).toBeCloseTo(50, 1);
    expect(weights.portfolioShare).toBeCloseTo(33.33, 1);
    expect(holdingWeights(100, 0, 100).investedWeight).toBe(0);
  });

  it('does not relabel an unknown category as Trading', () => {
    const allocation = buildAllocation(0, [
      {
        key: 'plot-1',
        name: 'Warehouse',
        category: 'Property',
        currentValue: 50,
        profit: 0,
        profitLabel: 'Recorded change',
      },
    ]);
    expect(allocation[0]?.label).toBe('Property');
    expect(allocation[0]?.key).not.toBe('trading');
  });
});
