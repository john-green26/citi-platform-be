import { buildAllocation, buildPerformance, summarise } from './figures';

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
});
