'use client';

import { useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { loginWithPassword, requestAuthOtp, verifyAuthOtp } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { OtpResendButton, useOtpCountdown } from './OtpResendButton';
import { PasswordField } from './PasswordField';

export function SigninForm({
  email,
  onEmailChange,
  signinMethod,
  onMethodChange,
  otpSent,
  demoCode,
  cooldown,
  onCooldownChange,
  onOtpSent,
  onClearOtp,
  onForgotClick,
  onSignedIn,
  onStatus,
  onError,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  signinMethod: 'password' | 'otp';
  onMethodChange: (m: 'password' | 'otp') => void;
  otpSent: boolean;
  demoCode: string | null;
  cooldown: number;
  onCooldownChange: React.Dispatch<React.SetStateAction<number>>;
  onOtpSent: (email: string, retryAfter: number, demo: string | null, msg: string) => void;
  onClearOtp: () => void;
  onForgotClick: () => void;
  onSignedIn: (email: string, needsPasswordSetup?: boolean) => void;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { setSession } = useAuth();
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);

  useOtpCountdown(cooldown, onCooldownChange);

  async function handlePasswordSignIn(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    setBusy(true);
    try {
      const auth = await loginWithPassword({ email, password });
      onClearOtp();
      setSession(auth);
      onStatus(`Signed in as ${auth.user.email}.`);
      onSignedIn(auth.user.email, auth.user.needsPasswordSetup);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestOtp(e?: React.FormEvent) {
    e?.preventDefault();
    onError('');
    setBusy(true);
    try {
      const res = await requestAuthOtp(email);
      onOtpSent(
        email,
        res.retryAfterSeconds ?? 60,
        res.demoCode ?? null,
        `Verification code sent to ${email} (expires in ${res.expiresInMinutes} mins).`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) onCooldownChange(err.retryAfterSeconds);
      onError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    setBusy(true);
    try {
      const auth = await verifyAuthOtp({ email, code: otpCode });
      onClearOtp();
      setSession(auth);
      onStatus(`Signed in as ${auth.user.email}.`);
      onSignedIn(auth.user.email, auth.user.needsPasswordSetup);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invalid OTP code.');
    } finally {
      setBusy(false);
    }
  }

  if (signinMethod === 'password') {
    return (
      <form onSubmit={handlePasswordSignIn} className="space-y-3">
        <div>
          <label htmlFor="signin-email" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            Email address
          </label>
          <input
            id="signin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
        </div>
        <PasswordField
          id="signin-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        <div className="flex items-center justify-between text-xs">
          <button type="button" onClick={onForgotClick} className="font-semibold text-[var(--color-brand-orange)] hover:underline">
            Forgot password?
          </button>
          <button
            type="button"
            onClick={() => {
              onMethodChange('otp');
              onError('');
            }}
            className="font-semibold text-[var(--color-ink)] hover:underline"
          >
            Sign in with email OTP
          </button>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <form onSubmit={handleRequestOtp} className="space-y-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="you@example.com"
          aria-label="Email address"
          className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
        />
        {!otpSent ? (
          <button
            type="submit"
            disabled={busy || cooldown > 0}
            className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send OTP'}
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--color-ink-muted)]">Code sent to {email}</span>
            <OtpResendButton secondsRemaining={cooldown} busy={busy} onResend={() => void handleRequestOtp()} />
          </div>
        )}
      </form>

      {demoCode && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <strong>Demo mode:</strong> your verification code is <code className="font-bold">{demoCode}</code>
        </div>
      )}

      {otpSent && (
        <form onSubmit={handleVerifyOtp} className="space-y-3">
          <input
            type="text"
            required
            minLength={6}
            maxLength={6}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            placeholder="6-digit OTP"
            aria-label="6-digit OTP"
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
          >
            Verify &amp; Sign in
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={() => {
          onMethodChange('password');
          onClearOtp();
          onError('');
        }}
        className="text-xs font-semibold text-[var(--color-brand-orange)] hover:underline"
      >
        Use password instead
      </button>
    </div>
  );
}
