'use client';

import {
  checkPasswordPolicyShape,
  getMinPasswordLengthForRole,
  getPasswordPolicyHint,
  PASSWORD_POLICY,
  UserRole,
} from '@letgethome/types';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

export function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength = 1,
  showStrengthHint = false,
  minPolicyLength,
  role,
  error,
}: {
  id: string;
  name?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  minLength?: number;
  showStrengthHint?: boolean;
  minPolicyLength?: number;
  role?: UserRole | string | null;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);

  const policyRole =
    role ??
    (minPolicyLength !== undefined && minPolicyLength >= PASSWORD_POLICY.ADMIN_MIN_LENGTH
      ? UserRole.ADMIN
      : UserRole.GUEST);
  const effectiveMin = minPolicyLength ?? getMinPasswordLengthForRole(policyRole);
  const check = checkPasswordPolicyShape(value, effectiveMin >= PASSWORD_POLICY.ADMIN_MIN_LENGTH ? 'ADMIN' : 'GUEST');
  const tooShort = value.length > 0 && value.length < effectiveMin;
  const hasMinLen = value.length >= effectiveMin;
  const score = tooShort
    ? 0
    : [hasMinLen, check.hasLetter, check.hasNumber, value.length >= effectiveMin + 4].filter(Boolean).length;
  const hintText = getPasswordPolicyHint(
    effectiveMin >= PASSWORD_POLICY.ADMIN_MIN_LENGTH ? 'ADMIN' : 'GUEST',
  );
  const strengthLabel = !value
    ? ''
    : tooShort
      ? 'Too short'
      : score <= 2
        ? 'Fair'
        : score === 3
          ? 'Good'
          : 'Strong';

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-[var(--color-ink)]">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name ?? id}
          type={visible ? 'text' : 'password'}
          required
          minLength={minLength}
          maxLength={PASSWORD_POLICY.MAX_LENGTH}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? '••••••••••'}
          aria-invalid={Boolean(error)}
          className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white pl-3 pr-11 text-sm"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
      {showStrengthHint && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--color-ink-muted)]">
            <span>{hintText}</span>
            {strengthLabel && (
              <span className={`font-semibold ${tooShort ? 'text-red-600' : 'text-[var(--color-ink)]'}`}>
                {strengthLabel}
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1 rounded-full ${
                  tooShort && step === 1
                    ? 'bg-red-500'
                    : score >= step
                      ? 'bg-[var(--color-brand-orange)]'
                      : 'bg-[var(--color-divider)]'
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
