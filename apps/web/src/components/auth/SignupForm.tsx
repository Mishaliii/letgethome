'use client';

import { getMinPasswordLengthForRole, isValidEmail, UserRole, type AuthResponse } from '@letgethome/types';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api-client';
import { signupWithPassword, verifyAuthOtp } from '../../lib/auth-api';
import { useAuth } from '../../lib/auth-store';
import { OtpResendButton, useOtpCountdown } from './OtpResendButton';
import { PasswordField } from './PasswordField';
import { createClientRequestId, formatOtpSentMessage, OTP_CHECK_SPAM_HINT } from './otp-message.util';

export function SignupForm({
  role = 'GUEST',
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
  onError,
}: {
  role?: 'GUEST' | 'OWNER';
  email: string;
  onEmailChange: (v: string) => void;
  initialReferralCode: string;
  otpSent: boolean;
  demoCode: string | null;
  cooldown: number;
  onCooldownChange: React.Dispatch<React.SetStateAction<number>>;
  onOtpSent: (email: string, retryAfter: number, demo: string | null, msg: string) => void;
  onClearOtp: () => void;
  onSignedIn: (auth: AuthResponse) => void;
  onError: (msg: string) => void;
}) {
  const { setSession } = useAuth();
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const requestKeyRef = useRef<string | null>(null);

  useOtpCountdown(cooldown, onCooldownChange);

  useEffect(() => {
    if (cooldown === 0) requestKeyRef.current = null;
  }, [cooldown]);

  const isOwner = role === 'OWNER';
  const minPolicyLength = getMinPasswordLengthForRole(role);
  const prefix = isOwner ? 'owner-signup' : 'user-signup';
  const acSection = isOwner ? 'section-owner-signup' : 'section-user-signup';

  async function handleSignup(e?: React.FormEvent) {
    e?.preventDefault();
    if (inFlightRef.current) return;
    onError('');

    if (name.trim().length < 2) { onError('Enter your full name (at least 2 characters).'); return; }
    if (isOwner && businessName.trim().length < 2) { onError('Enter your business or homestay name (at least 2 characters).'); return; }
    if (!isValidEmail(email)) { onError('Enter a valid email address.'); return; }
    if (isOwner && !/^[+\d][\d\s()-]{6,19}$/.test(phone.trim())) { onError('Enter a valid phone number.'); return; }
    if (password.length < minPolicyLength) { onError(`Password must be at least ${minPolicyLength} characters.`); return; }
    if (password !== confirmPassword) { onError('Passwords do not match.'); return; }

    inFlightRef.current = true;
    setBusy(true);
    const reqId = requestKeyRef.current ?? createClientRequestId();
    requestKeyRef.current = reqId;
    try {
      const res = await signupWithPassword({
        role: role === 'OWNER' ? UserRole.OWNER : UserRole.GUEST,
        name: name.trim(),
        email: email.trim(),
        ...(isOwner ? { businessName: businessName.trim(), phone: phone.trim() } : {}),
        password,
        confirmPassword,
        ...(!isOwner && referralCode.trim() ? { referralCode: referralCode.trim() } : {}),
        clientRequestId: reqId,
      });
      onOtpSent(
        email.trim(),
        res.retryAfterSeconds ?? 60,
        res.demoCode ?? null,
        formatOtpSentMessage(email.trim(), res),
      );
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) onCooldownChange(err.retryAfterSeconds);
      onError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    onError('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      onError('Enter the 6-digit OTP.');
      return;
    }
    setBusy(true);
    try {
      const auth = await verifyAuthOtp({
        email: email.trim(),
        code: otpCode.trim(),
        role,
        portalRole: role,
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(isOwner && businessName.trim() ? { businessName: businessName.trim() } : {}),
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

  if (!otpSent) {
    return (
      <form noValidate onSubmit={handleSignup} className="space-y-3">
        <div>
          <label htmlFor={`${prefix}-name`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            Full name
          </label>
          <input
            id={`${prefix}-name`}
            name={`${prefix}-name`}
            type="text"
            autoComplete={`${acSection} name`}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
        </div>
        {isOwner && (
          <div>
            <label htmlFor={`${prefix}-business`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
              Business or homestay name
            </label>
            <input
              id={`${prefix}-business`}
              name={`${prefix}-business`}
              type="text"
              autoComplete={`${acSection} organization`}
              maxLength={120}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Backwater Breeze Homestay"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
          </div>
        )}
        <div>
          <label htmlFor={`${prefix}-email`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            Email address
          </label>
          <input
            id={`${prefix}-email`}
            name={`${prefix}-email`}
            type="email"
            autoComplete={`${acSection} email`}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder={isOwner ? 'partner@example.com' : 'you@example.com'}
            className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />
        </div>
        {isOwner && (
          <div>
            <label htmlFor={`${prefix}-phone`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
              Phone number
            </label>
            <input
              id={`${prefix}-phone`}
              name={`${prefix}-phone`}
              type="tel"
              autoComplete={`${acSection} tel`}
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98470 00000"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
          </div>
        )}
        <PasswordField
          id={`${prefix}-password`}
          name={`${prefix}-password`}
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete={`${acSection} new-password`}
          minLength={minPolicyLength}
          minPolicyLength={minPolicyLength}
          showStrengthHint
        />
        <PasswordField
          id={`${prefix}-confirm-password`}
          name={`${prefix}-confirm-password`}
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete={`${acSection} new-password`}
          minLength={minPolicyLength}
          minPolicyLength={minPolicyLength}
        />
        {!isOwner && (
          <div>
            <label htmlFor={`${prefix}-referral`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
              Referral code (optional)
            </label>
            <input
              id={`${prefix}-referral`}
              name={`${prefix}-referral`}
              type="text"
              autoComplete="off"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              placeholder="Optional code"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm uppercase"
            />
          </div>
        )}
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
        <button type="button" onClick={onClearOtp} className="text-xs font-semibold text-[var(--color-ink-muted)] hover:underline">
          Edit details
        </button>
        <OtpResendButton secondsRemaining={cooldown} busy={busy} onResend={() => void handleSignup()} />
      </div>
      <form noValidate onSubmit={handleVerify} className="space-y-3">
        <div>
          <label htmlFor={`${prefix}-otp`} className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
            6-digit OTP
          </label>
          <input id={`${prefix}-otp`} name={`${prefix}-otp`} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="123456" className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        </div>
        <button type="submit" disabled={busy} className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white disabled:opacity-60">
          {busy ? 'Verifying...' : isOwner ? 'Verify & Register Owner account' : 'Verify & Create account'}
        </button>
        <p data-testid="otp-spam-hint" className="text-[11px] text-[var(--color-ink-muted)]">{OTP_CHECK_SPAM_HINT}</p>
      </form>
    </div>
  );
}
