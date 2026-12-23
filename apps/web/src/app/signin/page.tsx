'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { applyReferralCode } from '../../lib/account-api';
import { requestOtp, verifyOtp } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

function SignInContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const redirectTarget = sp.get('redirect') || '/account';
  const initialMode = sp.get('mode') === 'signup' || sp.get('ref') ? 'signup' : 'signin';

  const { user, setSession, clearSession } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState(sp.get('ref') ?? '');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (sp.get('ref')) setReferralCode(sp.get('ref') ?? '');
  }, [sp]);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await requestOtp(email);
      setOtpSent(true);
      setStatusMsg(
        res.demoCode
          ? `Demo mode: your code is ${res.demoCode}`
          : `OTP sent (expires in ${res.expiresInMinutes} mins).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const auth = await verifyOtp(
        email,
        otpCode,
        mode === 'signup' && name.trim() ? name.trim() : undefined,
      );
      setSession(auth);
      let refNote = '';
      if (mode === 'signup' && referralCode.trim()) {
        try {
          await applyReferralCode(referralCode.trim(), auth.accessToken);
          refNote = ' Referral code applied.';
        } catch (refErr) {
          refNote = ` (${refErr instanceof Error ? refErr.message : 'Referral not applied'})`;
        }
      }
      setStatusMsg(`Signed in as ${auth.user.email}.${refNote}`);
      if (sp.get('redirect')) router.push(redirectTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="lgh-container py-12 sm:py-16">
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 sm:p-8">
        <div className="flex gap-2 rounded-lg bg-white p-1" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => setMode('signin')}
            className={`min-h-[40px] flex-1 rounded-md text-sm font-semibold ${
              mode === 'signin' ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => setMode('signup')}
            className={`min-h-[40px] flex-1 rounded-md text-sm font-semibold ${
              mode === 'signup' ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
            }`}
          >
            Create account
          </button>
        </div>

        <h1 className="mt-5 text-2xl font-extrabold text-[var(--color-ink)]">
          {mode === 'signup' ? 'Create account with Email OTP' : 'Sign in with Email OTP'}
        </h1>
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          No password required. Enter your email to receive a 6-digit verification code.
        </p>

        {user ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-green-700">
              Signed in as <strong>{user.name}</strong> ({user.email})
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={redirectTarget}
                className="inline-flex min-h-[42px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white"
              >
                Go to account
              </Link>
              <Link
                href="/bookings"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-sm font-semibold"
              >
                My bookings
              </Link>
              <button
                type="button"
                onClick={clearSession}
                className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-sm font-medium"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <form onSubmit={handleRequestOtp} className="space-y-3">
              {mode === 'signup' && (
                <>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    aria-label="Full name"
                    className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value)}
                    placeholder="Referral code (optional)"
                    aria-label="Referral code"
                    className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm uppercase"
                  />
                </>
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address"
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
              >
                {otpSent ? 'Resend OTP' : 'Send OTP'}
              </button>
            </form>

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
                  {mode === 'signup' ? 'Verify & Create account' : 'Verify & Sign in'}
                </button>
              </form>
            )}
            {statusMsg && <p className="text-xs font-medium text-[var(--color-ink)]">{statusMsg}</p>}
            {error && <p className="text-xs font-medium text-red-600" role="alert">{error}</p>}
          </div>
        )}
      </div>
    </section>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading sign-in...</div>}>
      <SignInContent />
    </Suspense>
  );
}
