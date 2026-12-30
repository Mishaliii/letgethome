'use client';

import { getMinPasswordLengthForRole } from '@letgethome/types';
import { useState } from 'react';
import { changeAccountPassword } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { PasswordField } from './PasswordField';

export function ForceChangePasswordForm({
  onComplete,
}: {
  onComplete?: (message: string) => void;
}) {
  const { accessToken, user, clearSession } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!accessToken || !user?.mustChangePassword) return null;

  const minLen = getMinPasswordLengthForRole(user.role);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (password.length < minLen) {
      setError(`Password must be at least ${minLen} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await changeAccountPassword({ currentPassword, password, confirmPassword }, accessToken);
      await clearSession();
      onComplete?.('Password updated. Sign in with your new password.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-[var(--color-brand-orange)]/40 bg-[var(--color-cream-band)] p-5"
    >
      <div>
        <h2 className="text-sm font-bold text-[var(--color-ink)]">Password change required</h2>
        <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
          Set a new password (minimum {minLen} characters) before continuing.
        </p>
      </div>
      <PasswordField
        id="force-current-password"
        label="Current password"
        value={currentPassword}
        onChange={setCurrentPassword}
        autoComplete="current-password"
      />
      <PasswordField
        id="force-new-password"
        label="New password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        minLength={minLen}
        minPolicyLength={minLen}
        showStrengthHint
      />
      <PasswordField
        id="force-confirm-password"
        label="Confirm new password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
        minLength={minLen}
      />
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? 'Updating...' : 'Update password'}
      </button>
    </form>
  );
}
