'use client';

import { useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { loginWithPassword, requestAuthOtp, verifyAuthOtp } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { OtpResendButton, useOtpCountdown } from '../auth/OtpResendButton';
import { PasswordField } from '../auth/PasswordField';

export function CheckoutAuthBox({ onError }: { onError: (msg: string) => void }) {
  const { user, setSession } = useAuth();
  const [method, setMethod] = useState<'otp' | 'password'>('otp');
  const [guestName, setGuestName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [authStatus, setAuthStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useOtpCountdown(cooldown, setCooldown);

  async function handleRequestOtp(e?: React.FormEvent) {
    e?.preventDefault();
    onError('');
    setBusy(true);
    try {
      const res = await requestAuthOtp(email);
      setOtpSent(true);
      setCooldown(res.retryAfterSeconds ?? 60);
      setDemoCode(res.demoCode ?? null);
      setAuthStatus(`OTP sent (expires in ${res.expiresInMinutes} mins).`);
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
      onError(err instanceof Error ? err.message : 'Failed to request OTP');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    setBusy(true);
    try {
      const auth = await verifyAuthOtp({
        email,
        code: otpCode,
        ...(guestName.trim() ? { name: guestName.trim() } : {}),
      });
      setSession(auth);
      setAuthStatus(`Signed in as ${auth.user.email}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    setBusy(true);
    try {
      const auth = await loginWithPassword({ email, password });
      setSession(auth);
      setAuthStatus(`Signed in as ${auth.user.email}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invalid email or password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[var(--color-ink)]">1. Guest sign-in</h2>
        {!user && (
          <div className="flex gap-2 rounded-lg bg-white p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMethod('password')}
              className={`rounded px-2.5 py-1 ${method === 'password' ? 'bg-[var(--color-brand-orange)] text-white' : ''}`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => setMethod('otp')}
              className={`rounded px-2.5 py-1 ${method === 'otp' ? 'bg-[var(--color-brand-orange)] text-white' : ''}`}
            >
              Email OTP
            </button>
          </div>
        )}
      </div>

      {user ? (
        <p className="mt-2 text-sm text-green-700">
          Signed in as <strong>{user.name}</strong> ({user.email})
        </p>
      ) : method === 'password' ? (
        <form onSubmit={handlePasswordLogin} className="mt-3 space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Guest email"
            aria-label="Guest email"
            className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
          <PasswordField
            id="checkout-password"
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      ) : (
        <div className="mt-3 space-y-4">
          <form onSubmit={handleRequestOtp} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Full name"
              aria-label="Full name"
              className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Guest email"
              aria-label="Guest email"
              className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
            {!otpSent ? (
              <button
                type="submit"
                disabled={busy || cooldown > 0}
                className="min-h-[42px] rounded-lg bg-[var(--color-dark-panel)] px-4 text-sm font-semibold text-white disabled:opacity-60"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send OTP'}
              </button>
            ) : (
              <OtpResendButton secondsRemaining={cooldown} busy={busy} onResend={() => void handleRequestOtp()} />
            )}
          </form>

          {demoCode && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <strong>Demo mode:</strong> your verification code is <code className="font-bold">{demoCode}</code>
            </div>
          )}

          {otpSent && (
            <form onSubmit={handleVerifyOtp} className="flex flex-wrap gap-3">
              <input
                type="text"
                required
                minLength={6}
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit OTP"
                aria-label="6-digit OTP"
                className="min-h-[42px] w-44 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
              >
                Verify OTP
              </button>
            </form>
          )}
          {authStatus && <p className="text-xs text-[var(--color-ink-muted)]">{authStatus}</p>}
        </div>
      )}
    </section>
  );
}
