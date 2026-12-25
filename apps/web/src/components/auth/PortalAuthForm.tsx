'use client';

import { useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { loginWithPassword, requestAuthOtp, verifyAuthOtp } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { OtpResendButton, useOtpCountdown } from './OtpResendButton';
import { PasswordField } from './PasswordField';
import { formatOtpSentMessage } from './otp-message.util';

export function PortalAuthForm({
  role,
  emailPlaceholder,
  emailLabel,
  otpLabel,
  otpSubmitLabel,
  passwordSubmitLabel,
}: {
  role: 'OWNER' | 'ADMIN';
  emailPlaceholder: string;
  emailLabel: string;
  otpLabel: string;
  otpSubmitLabel: string;
  passwordSubmitLabel: string;
}) {
  const { setSession } = useAuth();
  const [method, setMethod] = useState<'password' | 'otp'>('password');
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useOtpCountdown(cooldown, setCooldown);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const auth = await loginWithPassword({ email, password });
      setSession(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await requestAuthOtp(email);
      setOtpSent(true);
      setCooldown(res.retryAfterSeconds ?? 60);
      setDemoCode(res.demoCode ?? null);
      setStatusMsg(formatOtpSentMessage(email, res));
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const auth = await verifyAuthOtp({
        email,
        code: otpCode,
        ...(role === 'OWNER'
          ? {
              role: 'OWNER',
              ...(name.trim() ? { name: name.trim() } : {}),
              ...(businessName.trim() ? { businessName: businessName.trim() } : {}),
            }
          : {}),
      });
      setSession(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="flex gap-2 rounded-lg bg-[var(--color-cream-page)] p-1">
        <button
          type="button"
          onClick={() => {
            setMethod('password');
            setError('');
          }}
          className={`min-h-[38px] flex-1 rounded-md text-xs font-semibold ${
            method === 'password' ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
          }`}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => {
            setMethod('otp');
            setError('');
          }}
          className={`min-h-[38px] flex-1 rounded-md text-xs font-semibold ${
            method === 'otp' ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
          }`}
        >
          Email OTP
        </button>
      </div>

      {method === 'password' ? (
        <form onSubmit={handlePasswordLogin} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={emailPlaceholder}
            aria-label={emailLabel}
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
          <PasswordField
            id={`${role.toLowerCase()}-password`}
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
          >
            {busy ? 'Signing in...' : passwordSubmitLabel}
          </button>
        </form>
      ) : (
        <>
          <form onSubmit={handleRequestOtp} className="space-y-3">
            {role === 'OWNER' && (
              <>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Owner full name (new accounts)"
                  aria-label="Owner full name"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
                />
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Business or homestay name (new accounts)"
                  aria-label="Business name"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
                />
              </>
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={emailPlaceholder}
              aria-label={emailLabel}
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
            {!otpSent ? (
              <button
                type="submit"
                disabled={busy || cooldown > 0}
                className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : role === 'OWNER' ? 'Send partner OTP' : 'Send admin OTP'}
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--color-ink-muted)]">{statusMsg}</span>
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
            <form onSubmit={handleVerifyOtp} className="space-y-3 border-t border-[var(--color-divider)] pt-3">
              <input
                type="text"
                required
                minLength={6}
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit OTP"
                aria-label={otpLabel}
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm tracking-widest"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60"
              >
                {otpSubmitLabel}
              </button>
            </form>
          )}
        </>
      )}

      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
