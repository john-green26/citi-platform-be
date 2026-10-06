import {
  canTransitionBond,
  canTransitionStatus,
  canTransitionStock,
  checkPassword,
  isLedgerApplied,
  isPasswordAcceptable,
  passwordStrength,
  suspensionBlockReason,
} from './rules';

describe('password rules', () => {
  it('accepts a strong matching password and rejects a short one', () => {
    const strong = checkPassword('Harbour-42', 'Harbour-42');
    expect(passwordStrength(strong)).toBe('Strong');
    expect(isPasswordAcceptable(strong)).toBe(true);

    const weak = checkPassword('harbour', 'harbour');
    expect(isPasswordAcceptable(weak)).toBe(false);
    expect(passwordStrength(weak)).toBe('Weak');
  });

  it('requires the confirmation to match', () => {
    const mismatched = checkPassword('Harbour-42', 'Harbour-41');
    expect(mismatched.matches).toBe(false);
    expect(isPasswordAcceptable(mismatched)).toBe(false);
  });

  it('allows only forward transaction, bond, and stock status changes', () => {
    expect(canTransitionStatus('PENDING', 'COMPLETED')).toBe(true);
    expect(canTransitionStatus('COMPLETED', 'PENDING')).toBe(false);
    expect(canTransitionStatus('COMPLETED', 'REVERSED')).toBe(true);
    expect(canTransitionStatus('REVERSED', 'COMPLETED')).toBe(false);
    expect(canTransitionBond('DRAFT', 'ACTIVE')).toBe(true);
    expect(canTransitionBond('CLOSED', 'ACTIVE')).toBe(false);
    expect(canTransitionStock('ACTIVE', 'SUSPENDED')).toBe(true);
    expect(canTransitionStock('CLOSED', 'ACTIVE')).toBe(false);
  });

  it('treats a completed ledger row as already applied', () => {
    expect(isLedgerApplied('Completed', false)).toBe(true);
    expect(isLedgerApplied('COMPLETED', false)).toBe(true);
    expect(isLedgerApplied('PENDING', false)).toBe(false);
    expect(isLedgerApplied('PENDING', true)).toBe(true);
  });

  it('lets an administrator suspend another administrator, not themselves or the last one', () => {
    const base = {
      actorId: 'admin-a',
      targetId: 'admin-b',
      targetIsAdmin: true,
      targetStatus: 'Active',
      nextStatus: 'Suspended',
      activeAdminCount: 2,
    };
    expect(suspensionBlockReason(base)).toBeNull();
    expect(suspensionBlockReason({ ...base, targetId: 'admin-a' })).toMatch(
      /own administrator/,
    );
    expect(suspensionBlockReason({ ...base, activeAdminCount: 1 })).toMatch(
      /last active administrator/,
    );
    expect(suspensionBlockReason({ ...base, targetIsAdmin: false })).toBeNull();
    expect(suspensionBlockReason({ ...base, nextStatus: 'Active' })).toBeNull();
  });
});
