'use client';

import type { AuthResponse, UserProfileResponse } from '@letgethome/types';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { AdminLoginForm } from '../../components/auth/AdminLoginForm';
import { ForceChangePasswordForm } from '../../components/auth/ForceChangePasswordForm';
import { ForgotPasswordForm } from '../../components/auth/ForgotPasswordForm';
import { SignInRoleSwitch, type SignInRoleChoice } from '../../components/auth/SignInRoleSwitch';
import { SigninForm } from '../../components/auth/SigninForm';
import { SignupForm } from '../../components/auth/SignupForm';
import { fetchOtpStatus } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { sanitizeRedirectPath } from '../../lib/redirect.util';

const PENDING_OTP_STORAGE_KEY = 'lgh_pending_auth_otp';

function resolveInitialRole(raw: string | null): SignInRoleChoice {
  const lower = raw?.trim().toLowerCase();
  if (lower === 'owner') return 'OWNER';
  if (lower === 'admin') return 'ADMIN';
  return 'GUEST';
}

function SignInContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const safeUserRedirect = sanitizeRedirectPath(sp.get('redirect'), '/');
  const initialMode = sp.get('mode') === 'signup' || sp.get('ref') ? 'signup' : 'signin';

  const { user, authReady } = useAuth();
  const [signInAs, setSignInAs] = useState<SignInRoleChoice>(() => resolveInitialRole(sp.get('role')));
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [signinMethod, setSigninMethod] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const getPostAuthDestination = useCallback(
    (signedUser: UserProfileResponse) => {
      if (signedUser.role === 'ADMIN') return '/admin';
      if (signedUser.role === 'OWNER') return '/owner';
      return safeUserRedirect;
    },
    [safeUserRedirect],
  );

  useEffect(() => {
    const paramRole = sp.get('role');
    if (paramRole) setSignInAs(resolveInitialRole(paramRole));
  }, [sp]);

  useEffect(() => {
    if (authReady && user && !user.mustChangePassword) {
      router.replace(getPostAuthDestination(user));
    }
  }, [authReady, getPostAuthDestination, router, user]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PENDING_OTP_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        email?: string;
        mode?: 'signin' | 'signup';
        role?: SignInRoleChoice;
      };
      if (!parsed.email) return;
      setEmail(parsed.email);
      if (parsed.role === 'OWNER' || parsed.role === 'GUEST') setSignInAs(parsed.role);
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
      sessionStorage.setItem(
        PENDING_OTP_STORAGE_KEY,
        JSON.stringify({ email: targetEmail, mode: targetMode, role: signInAs }),
      );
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

  function handleAuthSuccess(auth: AuthResponse) {
    if (auth.user.mustChangePassword) return;
    router.replace(getPostAuthDestination(auth.user));
  }

  if (authReady && user && !user.mustChangePassword) {
    return (
      <section className="lgh-container py-12 text-center text-sm text-[var(--color-ink-muted)]">
        Redirecting...
      </section>
    );
  }

  if (user?.mustChangePassword) {
    return (
      <section className="lgh-container py-12 sm:py-16">
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 sm:p-8">
          <ForceChangePasswordForm
            onComplete={(msg) => {
              setSignInAs('ADMIN');
              setMode('signin');
              setStatusMsg(msg);
            }}
          />
        </div>
      </section>
    );
  }

  const isPortalSignupCapable = signInAs === 'GUEST' || signInAs === 'OWNER';

  return (
    <section className="lgh-container py-12 sm:py-16">
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 sm:p-8">
        <SignInRoleSwitch
          value={signInAs}
          onChange={(roleKey) => {
            setSignInAs(roleKey);
            setMode('signin');
            setSigninMethod('password');
            setError('');
            setStatusMsg('');
            handleClearOtp();
          }}
        />

        {isPortalSignupCapable && mode !== 'forgot' && (
          <div className="flex gap-2 rounded-lg bg-white p-1" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => {
                setMode('signin');
                setError('');
                setStatusMsg('');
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
                setStatusMsg('');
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

        {mode === 'forgot' ? (
          <div className="mt-4">
            <ForgotPasswordForm
              initialEmail={email}
              minPolicyLength={signInAs === 'GUEST' ? 10 : 12}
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
        ) : signInAs === 'ADMIN' ? (
          <div className="mt-4 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Admin sign in</h1>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Two-step verification: enter your admin password, then verify with your 6-digit email OTP.
              </p>
            </div>
            <AdminLoginForm
              onSignedIn={handleAuthSuccess}
              onForgotClick={() => {
                setMode('forgot');
                setError('');
                setStatusMsg('');
              }}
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
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">
                {signInAs === 'OWNER'
                  ? mode === 'signup'
                    ? 'Register partner owner account'
                    : 'Partner Owner sign in'
                  : mode === 'signup'
                    ? 'Create your user account'
                    : 'Sign in to Let Get Home'}
              </h1>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                {mode === 'signup'
                  ? signInAs === 'OWNER'
                    ? 'Minimum 12-character password and email verification. Listings require admin approval.'
                    : 'Set a 10+ character password and verify your email with a 6-digit code.'
                  : signinMethod === 'password'
                    ? 'Enter your email and password, or use a one-time email code.'
                    : 'Enter your email to receive a 6-digit sign-in code.'}
              </p>
            </div>

            {mode === 'signin' ? (
              <SigninForm
                role={signInAs}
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
                  setStatusMsg('');
                }}
                onSignedIn={handleAuthSuccess}
                onError={setError}
              />
            ) : (
              <SignupForm
                role={signInAs}
                email={email}
                onEmailChange={setEmail}
                initialReferralCode={sp.get('ref') ?? ''}
                otpSent={otpSent}
                demoCode={demoCode}
                cooldown={cooldown}
                onCooldownChange={setCooldown}
                onOtpSent={handleOtpSent}
                onClearOtp={handleClearOtp}
                onSignedIn={handleAuthSuccess}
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
