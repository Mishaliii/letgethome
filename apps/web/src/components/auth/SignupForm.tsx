'use client';

import { useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { signupWithPassword, verifyAuthOtp } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { OtpResendButton, useOtpCountdown } from './OtpResendButton';
import { PasswordField } from './PasswordField';
import { formatOtpSentMessage } from './otp-message.util';

export function SignupForm({
  email,
  onEmailChange,
  initialReferralCode,
  otpSent,
  demoCode,
  cooldown,
  onCooldownChange,
  onOtpSent,
  onClearOtp,
  onSignedIn,
  onStatus,
  onError,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  initialReferralCode: string;
  otpSent: boolean;
  demoCode: string | null;
  cooldown: number;
  onCooldownChange: React.Dispatch<React.SetStateAction<number>>;
  onOtpSent: (email: string, retryAfter: number, demo: string | null, msg: string) => void;
  onClearOtp: () => void;
  onSignedIn: (email: string, needsPasswordSetup?: boolean) => void;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { setSession } = useAuth();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);

  useOtpCountdown(cooldown, onCooldownChange);

  async function handleSignup(e?: React.FormEvent) {
    e?.preventDefault();
    onError('');
    if (password !== confirmPassword) {
      onError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await signupWithPassword({
        name,
        email,
        password,
        confirmPassword,
        ...(referralCode.trim() ? { referralCode: referralCode.trim() } : {}),
      });
      onOtpSent(
        email,
        res.retryAfterSeconds ?? 60,
        res.demoCode ?? null,
        formatOtpSentMessage(email, res),
      );
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) onCooldownChange(err.retryAfterSeconds);
      onError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    setBusy(true);
    try {
      const auth = await verifyAuthOtp({
        email,
        code: otpCode,
        ...(name.trim() ? { name: name.trim() } : {}),
      });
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

  if (!otpSent) {
    return (
      <form onSubmit={handleSignup} className="space-y-3">
        <input
          type="text"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          aria-label="Full name"
          className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="you@example.com"
          aria-label="Email address"
          className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
        />
        <PasswordField
          id="signup-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={10}
          showStrengthHint
        />
        <PasswordField
          id="signup-confirm-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          minLength={10}
        />
        <input
          type="text"
          value={referralCode}
          onChange={(e) => setReferralCode(e.target.value)}
          placeholder="Referral code (optional)"
          aria-label="Referral code"
          className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm uppercase"
        />
        <button
          type="submit"
          disabled={busy || cooldown > 0}
          className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send verification code'}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {demoCode && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <strong>Demo mode:</strong> your verification code is <code className="font-bold">{demoCode}</code>
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClearOtp}
          className="text-xs font-semibold text-[var(--color-ink-muted)] hover:underline"
        >
          Edit details
        </button>
        <OtpResendButton secondsRemaining={cooldown} busy={busy} onResend={() => void handleSignup()} />
      </div>
      <form onSubmit={handleVerify} className="space-y-3">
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
          Verify &amp; Create account
        </button>
      </form>
    </div>
  );
}
