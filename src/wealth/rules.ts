export type PasswordCheck = {
  length: boolean;
  upper: boolean;
  lower: boolean;
  numberOrSymbol: boolean;
  matches: boolean;
};

export function checkPassword(password: string, confirm: string): PasswordCheck {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    numberOrSymbol: /[0-9]|[^A-Za-z0-9]/.test(password),
    matches: password.length > 0 && password === confirm,
  };
}

export function passwordStrength(check: PasswordCheck): 'Empty' | 'Weak' | 'Fair' | 'Strong' {
  const score = [check.length, check.upper, check.lower, check.numberOrSymbol].filter(Boolean).length;
  if (!check.length && !check.upper && !check.lower && !check.numberOrSymbol) return 'Empty';
  if (score <= 2) return 'Weak';
  if (score === 3) return 'Fair';
  return 'Strong';
}

export function isPasswordAcceptable(check: PasswordCheck): boolean {
  return check.length && check.upper && check.lower && check.numberOrSymbol && check.matches;
}
