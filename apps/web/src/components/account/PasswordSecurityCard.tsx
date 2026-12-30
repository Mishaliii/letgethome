'use client';

import { getMinPasswordLengthForRole } from '@letgethome/types';
import { useState } from 'react';
import { changeAccountPassword } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { PasswordField } from '../auth/PasswordField';
import { SetPasswordPrompt } from '../auth/SetPasswordPrompt';

export function PasswordSecurityCard() {
  const { accessToken, user, clearSession } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  if (!user || !accessToken) return null;

  if (user.needsPasswordSetup) {
    return <SetPasswordPrompt />;
  }

  const minLen = getMinPasswordLengthForRole(user.role);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    setMsg('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await changeAccountPassword({ currentPassword, password, confirmPassword }, accessToken);
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      setMsg('Password updated and active sessions signed out. Please sign in again.');
      clearSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleChangePassword}
      className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 space-y-4"
    >
      <div>
        <h2 className="text-lg font-bold text-[var(--color-ink)]">Password &amp; security</h2>
        <p className="text-xs text-[var(--color-ink-muted)]">
          Changing your password revokes all active sessions across devices.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <PasswordField
          id="current-password"
          label="Current password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
        />
        <PasswordField
          id="new-password"
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={minLen}
          minPolicyLength={minLen}
          showStrengthHint
        />
        <PasswordField
          id="confirm-new-password"
          label="Confirm new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          minLength={minLen}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="min-h-[42px] rounded-lg bg-[var(--color-dark-panel)] px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Updating...' : 'Update password'}
        </button>
        {msg && <span className="text-xs font-semibold text-green-700">{msg}</span>}
        {error && (
          <span className="text-xs font-medium text-red-600" role="alert">
            {error}
          </span>
        )}
      </div>
    </form>
  );
}
