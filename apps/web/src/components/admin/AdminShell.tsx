'use client';

import {
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Settings,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { requestOtp, verifyOtp } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

const ADMIN_TABS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/approvals', label: 'Approvals', icon: CheckCircle2 },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
  { href: '/admin/payouts', label: 'Payouts', icon: CreditCard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/marketing', label: 'Marketing', icon: Megaphone },
  { href: '/admin/support', label: 'Support', icon: LifeBuoy },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user, authReady, setSession } = useAuth();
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
      setStatusMsg(res.demoCode ? `Demo mode: your code is ${res.demoCode}` : `OTP sent to ${email}.`);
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
      const auth = await verifyOtp(email, otpCode);
      setSession(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setBusy(false);
    }
  }

  const isAdmin = user?.role === 'ADMIN';

  return (
    <section className="lgh-container py-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-5 py-4">
        <div className="flex items-center gap-3">
          <img src="/brand/logo.png" alt="Let Get Home" className="h-9 w-auto object-contain" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-brand-orange)]">
              Operations Admin Panel
            </p>
            <h1 className="text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">{title}</h1>
          </div>
        </div>
        {user && isAdmin && (
          <span className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[var(--color-ink)]">
            Admin: {user.email}
          </span>
        )}
      </div>

      {subtitle && <p className="mb-5 text-sm text-[var(--color-ink-muted)]">{subtitle}</p>}

      {!authReady ? (
        <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
          Checking admin session...
        </div>
      ) : !isAdmin ? (
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-extrabold text-[var(--color-ink)]">Admin sign in</h2>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            {user
              ? `Signed in as ${user.email} (${user.role}). Sign in with an ADMIN account to continue.`
              : 'Enter your Let Get Home administrator email to sign in with OTP.'}
          </p>
          <form onSubmit={handleRequestOtp} className="mt-4 space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@letgethome.com"
              aria-label="Admin email"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
            >
              Send admin OTP
            </button>
          </form>

          {otpSent && (
            <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3 border-t border-[var(--color-divider)] pt-4">
              <input
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit OTP"
                aria-label="Admin 6-digit OTP"
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm tracking-widest"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-semibold text-white disabled:opacity-60"
              >
                Verify &amp; Open Admin Panel
              </button>
            </form>
          )}
          {statusMsg && <p className="mt-3 text-xs text-[var(--color-ink-muted)]">{statusMsg}</p>}
          {error && <p className="mt-2 text-xs font-medium text-red-600" role="alert">{error}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <aside className="lg:col-span-1">
            <nav aria-label="Admin navigation" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {ADMIN_TABS.map((t) => {
                const Icon = t.icon;
                const active = pathname === t.href;
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    className={`flex min-h-[42px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 text-sm font-semibold ${
                      active
                        ? 'border-[var(--color-brand-orange)] bg-[var(--color-cream-page)] text-[var(--color-brand-orange)]'
                        : 'border-[var(--color-card-border)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
          <div className="lg:col-span-3">{children}</div>
        </div>
      )}
    </section>
  );
}
