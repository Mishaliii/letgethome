'use client';

import { isValidEmail, UserRole, type AuthResponse } from '@letgethome/types';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { loginWithPassword, requestAuthOtp, verifyAuthOtp } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { OtpResendButton, useOtpCountdown } from './OtpResendButton';
import { PasswordField } from './PasswordField';
import { createClientRequestId, formatOtpSentMessage, OTP_CHECK_SPAM_HINT } from './otp-message.util';

export function SigninForm({
  role = 'GUEST',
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
  onError,
}: {
  role?: 'GUEST' | 'OWNER';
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
  onSignedIn: (auth: AuthResponse) => void;
  onError: (msg: string) => void;
}) {
  const { setSession } = useAuth();
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const requestKeyRef = useRef<string | null>(null);

  useOtpCountdown(cooldown, onCooldownChange);

  useEffect(() => {
    if (cooldown === 0) requestKeyRef.current = null;
  }, [cooldown]);

  const prefix = role === 'OWNER' ? 'owner-signin' : 'user-signin';
  const acSection = role === 'OWNER' ? 'section-owner-signin' : 'section-user-signin';

  function validateEmail(raw: string): string | null {
    return isValidEmail(raw) ? null : 'Enter a valid email address.';
  }

  async function handlePasswordSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (inFlightRef.current) return;
    onError('');
    const emailErr = validateEmail(email);
    if (emailErr) { onError(emailErr); return; }
    if (!password) { onError('Enter your password.'); return; }
    inFlightRef.current = true;
    setBusy(true);
    try {
      const auth = await loginWithPassword({
        email: email.trim(),
        password,
        expectedRole: role === 'OWNER' ? UserRole.OWNER : UserRole.GUEST,
      });
      onClearOtp();
      setSession(auth);
      onSignedIn(auth);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleRequestOtp(e?: React.FormEvent) {
    e?.preventDefault();
    if (inFlightRef.current) return;
    onError('');
    const emailErr = validateEmail(email);
    if (emailErr) { onError(emailErr); return; }
    inFlightRef.current = true;
    setBusy(true);
    const reqId = requestKeyRef.current ?? createClientRequestId();
    requestKeyRef.current = reqId;
    try {
      const res = await requestAuthOtp(email.trim(), reqId);
      onOtpSent(
        email.trim(),
        res.retryAfterSeconds ?? 60,
        res.demoCode ?? null,
        formatOtpSentMessage(email.trim(), res),
      );
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) onCooldownChange(err.retryAfterSeconds);
      onError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      onError('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    try {
      const auth = await verifyAuthOtp({
        email: email.trim(),
        code: otpCode.trim(),
        role,
        portalRole: role,
      });
      onClearOtp();
      setSession(auth);
      onSignedIn(auth);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invalid OTP code.');
    } finally {
      setBusy(false);
    }
  }

  if (signinMethod === 'password') {
    return (
      <form noValidate onSubmit={handlePasswordSignIn} className="space-y-3">
        <div>
          <label htmlFor={`${prefix}-email`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            {role === 'OWNER' ? 'Owner email' : 'Email address'}
          </label>
          <input
            id={`${prefix}-email`}
            name={`${prefix}-email`}
            type="email"
            autoComplete={`${acSection} email`}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder={role === 'OWNER' ? 'partner@example.com' : 'you@example.com'}
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
        </div>
        <PasswordField
          id={`${prefix}-password`}
          name={`${prefix}-password`}
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete={`${acSection} current-password`}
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
          {busy ? 'Signing in...' : role === 'OWNER' ? 'Sign in as Owner' : 'Sign in'}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <form noValidate onSubmit={handleRequestOtp} className="space-y-3">
        <div>
          <label htmlFor={`${prefix}-otp-email`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            {role === 'OWNER' ? 'Owner email' : 'Email address'}
          </label>
          <input
            id={`${prefix}-otp-email`}
            name={`${prefix}-otp-email`}
            type="email"
            autoComplete={`${acSection} email`}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder={role === 'OWNER' ? 'partner@example.com' : 'you@example.com'}
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
        </div>
        {!otpSent ? (
          <button
            type="submit"
            disabled={busy || cooldown > 0}
            className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send OTP'}
          </button>
        ) : (
          <div className="flex items-center justify-end gap-2">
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
        <form noValidate onSubmit={handleVerifyOtp} className="space-y-3">
          <div>
            <label htmlFor={`${prefix}-otp-code`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
              6-digit OTP
            </label>
            <input
              id={`${prefix}-otp-code`}
              name={`${prefix}-otp-code`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="123456"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
          >
            {busy ? 'Verifying...' : 'Verify & Sign in'}
          </button>
          <p data-testid="otp-spam-hint" className="text-[11px] text-[var(--color-ink-muted)]">
            {OTP_CHECK_SPAM_HINT}
          </p>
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
