'use client';

import { getMinPasswordLengthForRole, isValidEmail, UserRole } from '@letgethome/types';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { fetchOtpStatus, forgotPasswordRequest, resetPasswordWithOtp } from '../../lib/auth-api';
import { OtpResendButton, useOtpCountdown } from './OtpResendButton';
import { PasswordField } from './PasswordField';
import { createClientRequestId, formatOtpSentMessage, OTP_CHECK_SPAM_HINT } from './otp-message.util';

export function ForgotPasswordForm({
  initialEmail = '',
  portalRole = UserRole.GUEST,
  minPolicyLength,
  onBack,
  onSuccess,
}: {
  initialEmail?: string;
  portalRole?: UserRole;
  minPolicyLength?: number;
  onBack: () => void;
  onSuccess: (email: string) => void;
}) {
  const effectiveMin = minPolicyLength ?? getMinPasswordLengthForRole(portalRole);
  const [email, setEmail] = useState(initialEmail);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const requestKeyRef = useRef<string | null>(null);

  useOtpCountdown(cooldown, setCooldown);

  useEffect(() => {
    if (cooldown === 0) requestKeyRef.current = null;
  }, [cooldown]);

  useEffect(() => {
    if (!email.includes('@')) return;
    void fetchOtpStatus(email)
      .then((res) => {
        if (res.retryAfterSeconds > 0) setCooldown(res.retryAfterSeconds);
      })
      .catch(() => {});
  }, [email]);

  async function sendResetCode() {
    if (inFlightRef.current) return;
    setError('');
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    inFlightRef.current = true;
    setBusy(true);
    const reqId = requestKeyRef.current ?? createClientRequestId();
    requestKeyRef.current = reqId;
    try {
      const res = await forgotPasswordRequest(email.trim(), portalRole, reqId);
      setCodeSent(true);
      setCooldown(res.retryAfterSeconds ?? 60);
      setDemoCode(res.demoCode ?? null);
      setStatusMsg(formatOtpSentMessage(email.trim(), res));
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) {
        setCooldown(err.retryAfterSeconds);
      }
      setError(err instanceof Error ? err.message : 'Unable to send reset code.');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit reset code.');
      return;
    }
    if (password.length < effectiveMin) {
      setError(`Password must be at least ${effectiveMin} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await resetPasswordWithOtp({ email: email.trim(), code: code.trim(), password, confirmPassword, portalRole });
      onSuccess(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[var(--color-ink)]">Reset your password</h2>
        <button type="button" onClick={onBack} className="text-xs font-semibold text-[var(--color-brand-orange)] hover:underline">
          Back to sign in
        </button>
      </div>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void sendResetCode();
        }}
        className="space-y-3"
      >
        <div>
          <label htmlFor="forgot-email" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
        </div>
        {!codeSent ? (
          <button
            type="submit"
            disabled={busy || cooldown > 0}
            className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send reset code'}
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--color-ink-muted)]">{statusMsg}</span>
            <OtpResendButton secondsRemaining={cooldown} busy={busy} onResend={() => void sendResetCode()} />
          </div>
        )}
      </form>

      {demoCode && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <strong>Demo mode:</strong> your verification code is <code className="font-bold">{demoCode}</code>
        </div>
      )}

      {codeSent && (
        <form noValidate onSubmit={handleReset} className="space-y-3">
          <div>
            <label htmlFor="reset-code" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
              6-digit reset code
            </label>
            <input
              id="reset-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
          </div>
          <PasswordField
            id="reset-new-password"
            label="New password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            minLength={effectiveMin}
            minPolicyLength={effectiveMin}
            showStrengthHint
          />
          <PasswordField
            id="reset-confirm-password"
            label="Confirm new password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            minLength={effectiveMin}
            minPolicyLength={effectiveMin}
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
          >
            {busy ? 'Updating...' : 'Reset password'}
          </button>
          <p data-testid="otp-spam-hint" className="text-[11px] text-[var(--color-ink-muted)]">{OTP_CHECK_SPAM_HINT}</p>
        </form>
      )}

      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
