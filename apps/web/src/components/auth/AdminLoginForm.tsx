'use client';

import { PASSWORD_POLICY, type AuthResponse } from '@letgethome/types';
import { useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { adminLoginResend, adminLoginStart, adminLoginVerify } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { OtpResendButton, useOtpCountdown } from './OtpResendButton';
import { PasswordField } from './PasswordField';
import { formatOtpSentMessage } from './otp-message.util';

export function AdminLoginForm({
  onSignedIn,
  onForgotClick,
  onStatus,
  onError,
}: {
  onSignedIn: (auth: AuthResponse) => void;
  onForgotClick?: () => void;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);

  useOtpCountdown(cooldown, setCooldown);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      onError('Enter a valid admin email address.');
      return;
    }
    if (!password) {
      onError('Enter your admin password.');
      return;
    }
    setBusy(true);
    try {
      const res = await adminLoginStart({ email: email.trim(), password });
      if (res.requiresOtp === false && res.auth) {
        setSession(res.auth);
        onSignedIn(res.auth);
        return;
      }
      if (!res.challengeToken) {
        throw new Error('Unable to start admin verification challenge.');
      }
      setChallengeToken(res.challengeToken);
      setCooldown(res.retryAfterSeconds ?? 60);
      setDemoCode(res.demoCode ?? null);
      const targetEmail = res.otpTargetHint ?? email.trim();
      onStatus(formatOtpSentMessage(targetEmail, res));
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) {
        setCooldown(err.retryAfterSeconds);
      }
      onError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!challengeToken) return;
    onError('');
    setBusy(true);
    try {
      const res = await adminLoginResend({ challengeToken });
      setCooldown(res.retryAfterSeconds ?? 60);
      setDemoCode(res.demoCode ?? null);
      onStatus(formatOtpSentMessage(email.trim(), res));
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) {
        setCooldown(err.retryAfterSeconds);
      }
      onError(err instanceof Error ? err.message : 'Unable to resend OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeToken) return;
    onError('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      onError('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    try {
      const auth = await adminLoginVerify({ challengeToken, code: otpCode.trim() });
      setChallengeToken(null);
      setOtpCode('');
      setSession(auth);
      onSignedIn(auth);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invalid OTP code.');
    } finally {
      setBusy(false);
    }
  }

  if (!challengeToken) {
    return (
      <form noValidate onSubmit={handleStart} className="space-y-3">
        <div>
          <label htmlFor="admin-login-email" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            Admin email
          </label>
          <input
            id="admin-login-email"
            name="admin-signin-email"
            type="email"
            autoComplete="section-admin-signin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@letgethome.com"
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
        </div>
        <PasswordField
          id="admin-login-password"
          name="admin-signin-password"
          label="Admin password"
          value={password}
          onChange={setPassword}
          autoComplete="section-admin-signin current-password"
          minLength={1}
          minPolicyLength={PASSWORD_POLICY.ADMIN_MIN_LENGTH}
        />
        {onForgotClick && (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={onForgotClick}
              className="text-xs font-semibold text-[var(--color-brand-orange)] hover:underline"
            >
              Forgot password?
            </button>
          </div>
        )}
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
        >
          {busy ? 'Checking credentials...' : 'Continue to verification'}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setChallengeToken(null);
            setOtpCode('');
            setDemoCode(null);
            onStatus('');
            onError('');
          }}
          className="text-xs font-semibold text-[var(--color-ink-muted)] hover:underline"
        >
          Back to password
        </button>
        <OtpResendButton secondsRemaining={cooldown} busy={busy} onResend={() => void handleResend()} />
      </div>

      {demoCode && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <strong>Demo mode:</strong> your verification code is <code className="font-bold">{demoCode}</code>
        </div>
      )}

      <form noValidate onSubmit={handleVerify} className="space-y-3">
        <label htmlFor="admin-step2-otp" className="block text-xs font-semibold text-[var(--color-ink)]">
          Admin 6-digit verification code
        </label>
        <input
          id="admin-step2-otp"
          name="admin-step2-otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={otpCode}
          onChange={(e) => setOtpCode(e.target.value)}
          placeholder="6-digit OTP"
          className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm tracking-widest"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
        >
          {busy ? 'Verifying...' : 'Verify & Sign in as Admin'}
        </button>
      </form>
    </div>
  );
}
