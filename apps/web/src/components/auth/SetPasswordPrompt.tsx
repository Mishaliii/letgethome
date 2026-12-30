'use client';

import { getMinPasswordLengthForRole } from '@letgethome/types';
import { useState } from 'react';
import { setInitialPassword } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { PasswordField } from './PasswordField';

export function SetPasswordPrompt({
  minPolicyLength,
  onComplete,
}: {
  minPolicyLength?: number;
  onComplete?: () => void;
}) {
  const { accessToken, user, setSession } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  if (!accessToken || !user?.needsPasswordSetup) return null;

  const effectiveMin = minPolicyLength ?? getMinPasswordLengthForRole(user.role);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const auth = await setInitialPassword({ password, confirmPassword }, accessToken);
      setSession(auth);
      setDoneMsg('Password saved. You can now sign in with email and password.');
      setPassword('');
      setConfirmPassword('');
      onComplete?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-[var(--color-brand-orange)]/40 bg-[var(--color-cream-band)] p-5 space-y-3"
    >
      <div>
        <h3 className="text-sm font-bold text-[var(--color-ink)]">Set a password for faster sign-in</h3>
        <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
          Your account currently uses email codes only. Add a password to sign in directly next time.
        </p>
      </div>
      <PasswordField
        id="setup-password"
        label="New password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        minLength={effectiveMin}
        minPolicyLength={effectiveMin}
        showStrengthHint
      />
      <PasswordField
        id="setup-confirm-password"
        label="Confirm password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
        minLength={effectiveMin}
      />
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
      {doneMsg && <p className="text-xs font-semibold text-green-700">{doneMsg}</p>}
      <button
        type="submit"
        disabled={busy}
        className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? 'Saving...' : 'Save password'}
      </button>
    </form>
  );
}
