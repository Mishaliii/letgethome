export const PASSWORD_POLICY = {
  GUEST_MIN_LENGTH: 8,
  OWNER_MIN_LENGTH: 8,
  ADMIN_MIN_LENGTH: 10,
  MAX_LENGTH: 128,
} as const;

export function getMinPasswordLengthForRole(role?: string | null): number {
  return role === 'ADMIN' ? PASSWORD_POLICY.ADMIN_MIN_LENGTH : PASSWORD_POLICY.GUEST_MIN_LENGTH;
}

export function getPasswordPolicyHint(role?: string | null): string {
  const min = getMinPasswordLengthForRole(role);
  return `At least ${min} characters (max ${PASSWORD_POLICY.MAX_LENGTH}), 1 letter, 1 number (avoid common words)`;
}

export function checkPasswordPolicyShape(
  password: string,
  role?: string | null,
): {
  minLength: number;
  hasMinLength: boolean;
  withinMaxLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  valid: boolean;
} {
  const minLength = getMinPasswordLengthForRole(role);
  const hasMinLength = password.length >= minLength;
  const withinMaxLength = password.length <= PASSWORD_POLICY.MAX_LENGTH;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  return {
    minLength,
    hasMinLength,
    withinMaxLength,
    hasLetter,
    hasNumber,
    valid: hasMinLength && withinMaxLength && hasLetter && hasNumber,
  };
}
