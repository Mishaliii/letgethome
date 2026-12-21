'use client';

import Link from 'next/link';
import { useState } from 'react';
import { requestOtp, verifyOtp } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

export default function SignInPage() {
  const { user, setSession, clearSession } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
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
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const auth = await verifyOtp(email, otpCode, name || undefined);
      setSession(auth);
      setStatusMsg(`Signed in as ${auth.user.email}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    }
  }

  return (
    <section className="lgh-container py-14">
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8">
        <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Sign in with Email OTP</h1>
        {user ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-green-700">
              Signed in as <strong>{user.name}</strong> ({user.email})
            </p>
            <div className="flex gap-3">
              <Link href="/stays" className="inline-flex min-h-[42px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white">
                Browse stays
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
          <div className="mt-4 space-y-4">
            <form onSubmit={handleRequestOtp} className="space-y-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name (optional)"
                aria-label="Full name"
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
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
                className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white"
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
                  className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white"
                >
                  Verify &amp; Sign in
                </button>
              </form>
            )}
            {statusMsg && <p className="text-xs font-medium text-[var(--color-ink)]">{statusMsg}</p>}
            {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
