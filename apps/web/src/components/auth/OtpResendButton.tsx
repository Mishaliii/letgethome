'use client';

import { useEffect } from 'react';

export function useOtpCountdown(seconds: number, setSeconds: React.Dispatch<React.SetStateAction<number>>) {
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setInterval(() => {
      setSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [seconds, setSeconds]);
}

export function OtpResendButton({
  secondsRemaining,
  busy,
  onResend,
  idleLabel = 'Resend OTP',
}: {
  secondsRemaining: number;
  busy: boolean;
  onResend: () => void;
  idleLabel?: string;
}) {
  const disabled = busy || secondsRemaining > 0;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onResend}
      className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {secondsRemaining > 0 ? `Resend in ${secondsRemaining}s` : idleLabel}
    </button>
  );
}
