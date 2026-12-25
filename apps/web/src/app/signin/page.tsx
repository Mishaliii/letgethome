'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AdminLoginForm } from '../../components/auth/AdminLoginForm';
import { ForceChangePasswordForm } from '../../components/auth/ForceChangePasswordForm';
import { ForgotPasswordForm } from '../../components/auth/ForgotPasswordForm';
import { SetPasswordPrompt } from '../../components/auth/SetPasswordPrompt';
import { SignInRoleSwitch, type SignInRoleChoice } from '../../components/auth/SignInRoleSwitch';
import { SigninForm } from '../../components/auth/SigninForm';
import { SignupForm } from '../../components/auth/SignupForm';
import { fetchOtpStatus } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';

const PENDING_OTP_STORAGE_KEY = 'lgh_pending_auth_otp';

function SignInContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const redirectTarget = sp.get('redirect') || '/account';
  const initialMode = sp.get('mode') === 'signup' || sp.get('ref') ? 'signup' : 'signin';

  const { user, clearSession } = useAuth();
  const [signInAs, setSignInAs] = useState<SignInRoleChoice>('GUEST');
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [signinMethod, setSigninMethod] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PENDING_OTP_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as { email?: string; mode?: 'signin' | 'signup' };
      if (!parsed.email) return;
      setEmail(parsed.email);
      if (parsed.mode === 'signup') setMode('signup');
      else {
        setMode('signin');
        setSigninMethod('otp');
      }
      setOtpSent(true);
      void fetchOtpStatus(parsed.email)
        .then((res) => setCooldown(res.retryAfterSeconds))
        .catch(() => {});
    } catch {
      // Ignore storage errors
    }
  }, []);

  function handleOtpSent(targetEmail: string, retryAfter: number, demo: string | null, msg: string) {
    setOtpSent(true);
    setCooldown(retryAfter);
    setDemoCode(demo);
    setStatusMsg(msg);
    try {
      const targetMode = mode === 'signup' ? 'signup' : 'signin';
      sessionStorage.setItem(PENDING_OTP_STORAGE_KEY, JSON.stringify({ email: targetEmail, mode: targetMode }));
    } catch {
      // Ignore storage errors
    }
  }

  function handleClearOtp() {
    setOtpSent(false);
    setDemoCode(null);
    try {
      sessionStorage.removeItem(PENDING_OTP_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function handleSignedIn(_signedEmail: string, needsPasswordSetup?: boolean) {
    if (sp.get('redirect') && !needsPasswordSetup) {
      router.push(redirectTarget);
    }
  }

  return (
    <section className="lgh-container py-12 sm:py-16">
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 sm:p-8">
        {!user && (
          <SignInRoleSwitch
            value={signInAs}
            onChange={(roleKey) => {
              setSignInAs(roleKey);
              setError('');
              setStatusMsg('');
              handleClearOtp();
            }}
          />
        )}

        {!user && signInAs === 'GUEST' && mode !== 'forgot' && (
          <div className="flex gap-2 rounded-lg bg-white p-1" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => {
                setMode('signin');
                setError('');
                handleClearOtp();
              }}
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
              onClick={() => {
                setMode('signup');
                setError('');
                handleClearOtp();
              }}
              className={`min-h-[40px] flex-1 rounded-md text-sm font-semibold ${
                mode === 'signup' ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
              }`}
            >
              Create account
            </button>
          </div>
        )}

        {user ? (
          <div className="mt-5 space-y-4">
            <h1 className="text-xl font-extrabold text-[var(--color-ink)]">You are signed in</h1>
            <p className="text-sm text-green-700">
              Signed in as <strong>{user.name}</strong> ({user.email})
            </p>
            {user.mustChangePassword && (
              <ForceChangePasswordForm
                onComplete={(msg) => {
                  setSignInAs('ADMIN');
                  setStatusMsg(msg);
                }}
              />
            )}
            {!user.mustChangePassword && user.needsPasswordSetup && <SetPasswordPrompt />}
            <div className="flex flex-wrap gap-3">
              <Link
                href={user.role === 'ADMIN' ? '/admin' : redirectTarget}
                className="inline-flex min-h-[42px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white"
              >
                {user.role === 'ADMIN' ? 'Go to Admin Panel' : 'Go to account'}
              </Link>
              <Link
                href="/bookings"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-sm font-semibold"
              >
                My bookings
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearSession();
                  setMode('signin');
                  setSigninMethod('password');
                  setStatusMsg('');
                  setError('');
                }}
                className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-sm font-medium"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : signInAs === 'OWNER' ? (
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Partner / Owner sign in</h1>
            <p className="text-sm text-[var(--color-ink-muted)]">
              Manage your stays, room rates, calendar availability, and payouts in the Owner Panel.
            </p>
            <Link
              href="/owner"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-bold text-white"
            >
              Go to Owner Panel
            </Link>
          </div>
        ) : signInAs === 'ADMIN' ? (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Admin sign in</h1>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Two-step verification: enter your admin password, then verify with your 6-digit email OTP.
              </p>
            </div>
            <AdminLoginForm
              onSignedIn={handleSignedIn}
              onStatus={setStatusMsg}
              onError={setError}
            />
            {statusMsg && <p className="text-xs font-medium text-[var(--color-ink)]">{statusMsg}</p>}
            {error && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {error}
              </p>
            )}
          </div>
        ) : mode === 'forgot' ? (
          <div className="mt-2">
            <ForgotPasswordForm
              initialEmail={email}
              onBack={() => {
                setMode('signin');
                setSigninMethod('password');
                setError('');
              }}
              onSuccess={(resetEmail) => {
                setEmail(resetEmail);
                setMode('signin');
                setSigninMethod('password');
                setStatusMsg('Password updated. Sign in with your new password.');
              }}
            />
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">
                {mode === 'signup' ? 'Create your account' : 'Sign in to Let Get Home'}
              </h1>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                {mode === 'signup'
                  ? 'Set a password and verify your email with a 6-digit code.'
                  : signinMethod === 'password'
                    ? 'Enter your email and password, or use a one-time email code.'
                    : 'Enter your email to receive a 6-digit sign-in code.'}
              </p>
            </div>

            {mode === 'signin' ? (
              <SigninForm
                email={email}
                onEmailChange={setEmail}
                signinMethod={signinMethod}
                onMethodChange={setSigninMethod}
                otpSent={otpSent}
                demoCode={demoCode}
                cooldown={cooldown}
                onCooldownChange={setCooldown}
                onOtpSent={handleOtpSent}
                onClearOtp={handleClearOtp}
                onForgotClick={() => {
                  setMode('forgot');
                  setError('');
                }}
                onSignedIn={handleSignedIn}
                onStatus={setStatusMsg}
                onError={setError}
              />
            ) : (
              <SignupForm
                email={email}
                onEmailChange={setEmail}
                initialReferralCode={sp.get('ref') ?? ''}
                otpSent={otpSent}
                demoCode={demoCode}
                cooldown={cooldown}
                onCooldownChange={setCooldown}
                onOtpSent={handleOtpSent}
                onClearOtp={handleClearOtp}
                onSignedIn={handleSignedIn}
                onStatus={setStatusMsg}
                onError={setError}
              />
            )}

            {statusMsg && <p className="text-xs font-medium text-[var(--color-ink)]">{statusMsg}</p>}
            {error && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {error}
              </p>
            )}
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
