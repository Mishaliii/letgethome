'use client';

import { isValidEmail } from '@letgethome/types';
import { useRef, useState } from 'react';
import { confirmAdminEmailChange, requestAdminEmailChange } from '../../lib/admin-team-api';
import { useAuth } from '../../lib/auth-store';
import { createClientRequestId, formatOtpSentMessage, OTP_CHECK_SPAM_HINT } from '../auth/otp-message.util';
import { PasswordField } from '../auth/PasswordField';

export function AdminEmailChangeCard({
  onSuccess,
  onError,
}: {
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { accessToken, user, setSession } = useAuth();
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const requestKeyRef = useRef<string | null>(null);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || inFlightRef.current) return;
    onError('');
    setStatusNote('');
    if (!isValidEmail(newEmail)) {
      onError('Enter a valid new email address.');
      return;
    }
    if (!currentPassword) {
      onError('Enter your current admin password.');
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    const reqId = requestKeyRef.current ?? createClientRequestId();
    requestKeyRef.current = reqId;
    try {
      const res = await requestAdminEmailChange(
        { newEmail: newEmail.trim(), currentPassword, clientRequestId: reqId },
        accessToken,
      );
      setOtpSent(true);
      setDemoCode(res.demoCode ?? null);
      setStatusNote(
        formatOtpSentMessage(res.newEmail, {
          message: res.message,
          expiresInMinutes: res.expiresInMinutes,
          retryAfterSeconds: res.retryAfterSeconds,
          cooldownSeconds: 60,
          mailerProvider: res.mailerProvider,
          demoCode: res.demoCode,
        }),
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to send email change code.');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    onError('');
    if (!/^\d{6}$/.test(code.trim())) {
      onError('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    try {
      const auth = await confirmAdminEmailChange(
        { newEmail: newEmail.trim(), code: code.trim() },
        accessToken,
      );
      setSession(auth);
      setOtpSent(false);
      setCode('');
      setCurrentPassword('');
      setNewEmail('');
      setDemoCode(null);
      setStatusNote('');
      onSuccess(`Updated your admin sign-in email to ${auth.user.email}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to confirm email change.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
      <h2 className="text-base font-bold text-[var(--color-ink)]">Change my sign-in email</h2>
      <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
        Current sign-in email: <strong>{user?.email ?? ''}</strong>. Confirming a one-time code sent to the new address updates your login email and refreshes your session.
      </p>

      {!otpSent ? (
        <form noValidate onSubmit={handleRequest} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="admin-email-change-new" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
              New email address
            </label>
            <input
              id="admin-email-change-new"
              name="admin-email-change-new"
              type="email"
              autoComplete="off"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new-admin@letgethome.com"
              className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
          </div>
          <PasswordField
            id="admin-email-change-password"
            name="admin-email-change-password"
            label="Current password"
            value={currentPassword}
            onChange={setCurrentPassword}
            autoComplete="current-password"
            minLength={1}
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] rounded-lg bg-[var(--color-dark-panel)] px-4 text-xs font-bold text-white disabled:opacity-60"
            >
              {busy ? 'Sending verification code...' : 'Send code to new email'}
            </button>
          </div>
        </form>
      ) : (
        <form noValidate onSubmit={handleConfirm} className="mt-4 space-y-3">
          {statusNote && <p className="text-xs font-medium text-[var(--color-ink)]">{statusNote}</p>}
          <p data-testid="otp-spam-hint" className="text-[11px] text-[var(--color-ink-muted)]">{OTP_CHECK_SPAM_HINT}</p>
          {demoCode && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <strong>Demo mode:</strong> your email change code is <code className="font-bold">{demoCode}</code>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="admin-email-change-code" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
                6-digit verification code
              </label>
              <input
                id="admin-email-change-code"
                name="admin-email-change-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="min-h-[42px] w-44 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white disabled:opacity-60"
            >
              {busy ? 'Confirming...' : 'Confirm email change'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setCode('');
                setDemoCode(null);
              }}
              className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] px-3 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
