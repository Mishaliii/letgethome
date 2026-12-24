'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

export function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength = 1,
  showStrengthHint = false,
  minPolicyLength = 10,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  minLength?: number;
  showStrengthHint?: boolean;
  minPolicyLength?: number;
}) {
  const [visible, setVisible] = useState(false);

  const hasMinLen = value.length >= minPolicyLength;
  const hasLetter = /[A-Za-z]/.test(value);
  const hasNumber = /\d/.test(value);
  const score = [hasMinLen, hasLetter, hasNumber, value.length >= minPolicyLength + 4].filter(Boolean).length;
  const strengthLabel = !value ? '' : score <= 1 ? 'Weak' : score <= 2 ? 'Fair' : score === 3 ? 'Good' : 'Strong';

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-[var(--color-ink)]">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          minLength={minLength}
          maxLength={128}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? '••••••••••'}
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
      {showStrengthHint && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--color-ink-muted)]">
            <span>
              At least {minPolicyLength} chars, 1 letter, 1 number (avoid common words)
            </span>
            {strengthLabel && <span className="font-semibold text-[var(--color-ink)]">{strengthLabel}</span>}
          </div>
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1 rounded-full ${
                  score >= step ? 'bg-[var(--color-brand-orange)]' : 'bg-[var(--color-divider)]'
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
