'use client';

import {
  BedDouble,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  IndianRupee,
  LayoutDashboard,
  MessageSquare,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { requestOtp } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';
import { verifyOwnerOtp } from '../../lib/owner-api';

const OWNER_TABS = [
  { href: '/owner', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/owner/properties', label: 'Properties', icon: Building2 },
  { href: '/owner/rooms', label: 'Rooms & rates', icon: BedDouble },
  { href: '/owner/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/owner/bookings', label: 'Bookings', icon: Clock },
  { href: '/owner/earnings', label: 'Earnings', icon: IndianRupee },
  { href: '/owner/reviews', label: 'Reviews', icon: MessageSquare },
  { href: '/owner/documents', label: 'Documents', icon: FileText },
  { href: '/owner/profile', label: 'Profile', icon: UserRound },
];

export function OwnerShell({
  title,
  subtitle,
  allowPending = false,
  children,
}: {
  title: string;
  subtitle?: string;
  allowPending?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user, authReady, setSession } = useAuth();
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await requestOtp(email);
      setOtpSent(true);
      setStatusMsg(
        res.demoCode ? `Demo mode: your code is ${res.demoCode}` : `OTP sent to ${email}.`,
      );
    } catch (err) {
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
      const auth = await verifyOwnerOtp({
        email,
        code: otpCode,
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(businessName.trim() ? { businessName: businessName.trim() } : {}),
      });
      setSession(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setBusy(false);
    }
  }

  const isOwner = user?.role === 'OWNER';
  const isApproved = isOwner && user?.ownerStatus === 'APPROVED';

  return (
    <section className="lgh-container py-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-5 py-4">
        <div className="flex items-center gap-3">
          <img src="/brand/logo.png" alt="Let Get Home" className="h-9 w-auto object-contain" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-brand-orange)]">
              Partner Owner Panel
            </p>
            <h1 className="text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">{title}</h1>
          </div>
        </div>
        {user && isOwner && (
          <span className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[var(--color-ink)]">
            Account: {user.ownerStatus ?? 'PENDING'}
          </span>
        )}
      </div>

      {subtitle && <p className="mb-5 text-sm text-[var(--color-ink-muted)]">{subtitle}</p>}

      {!authReady ? (
        <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
          Checking partner session...
        </div>
      ) : !isOwner ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-[var(--color-card-border)] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-extrabold text-[var(--color-ink)]">Owner sign in &amp; onboarding</h2>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {user
              ? 'You are signed in as a guest. Verify your email below to register or switch to your Owner partner account.'
              : 'Sign in with your partner email OTP, or register a new property owner account.'}
          </p>
          <form onSubmit={handleRequestOtp} className="mt-4 space-y-3">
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
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@example.com"
              aria-label="Owner email"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white"
            >
              {otpSent ? 'Resend OTP' : 'Send partner OTP'}
            </button>
          </form>

          {otpSent && (
            <form onSubmit={handleVerifyOtp} className="mt-3 space-y-3">
              <input
                type="text"
                required
                minLength={6}
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit OTP"
                aria-label="Partner 6-digit OTP"
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white"
              >
                Verify &amp; Open Owner Panel
              </button>
            </form>
          )}
          {statusMsg && <p className="mt-3 text-xs font-medium text-[var(--color-ink)]">{statusMsg}</p>}
          {error && <p className="mt-2 text-xs font-medium text-red-600" role="alert">{error}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[230px_1fr]">
          <aside aria-label="Owner panel sections">
            <nav className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {OWNER_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = pathname === tab.href;
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold ${
                      active
                        ? 'border-[var(--color-brand-orange)] bg-[var(--color-cream-chip)] text-[var(--color-brand-orange)]'
                        : 'border-[var(--color-card-border)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>

          <div className="space-y-5">
            {!isApproved && (
              <div className="rounded-xl border border-[#E8B36A] bg-[var(--color-offer-fill)] p-6">
                <h2 className="text-lg font-extrabold text-[var(--color-ink)]">
                  Waiting for admin approval
                </h2>
                <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                  Your owner account status is currently <strong>{user.ownerStatus ?? 'PENDING'}</strong>.
                  Once an admin approves your partner profile, you can create properties, configure rates, and manage bookings.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    href="/owner/documents"
                    className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white"
                  >
                    Upload KYC documents
                  </Link>
                  <Link
                    href="/owner/profile"
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Complete business profile
                  </Link>
                </div>
              </div>
            )}
            {isApproved || allowPending ? children : null}
          </div>
        </div>
      )}
    </section>
  );
}
