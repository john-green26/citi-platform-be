import { checkPassword, isPasswordAcceptable, passwordStrength } from './rules';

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
});
