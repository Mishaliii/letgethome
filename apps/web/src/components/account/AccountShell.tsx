'use client';

import { Award, CalendarDays, Gift, Heart, LogOut, UserRound, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '../../lib/auth-store';

const ACCOUNT_TABS = [
  { href: '/account', label: 'Profile', icon: UserRound },
  { href: '/bookings', label: 'My bookings', icon: CalendarDays },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
  { href: '/rewards', label: 'Rewards & referrals', icon: Award },
  { href: '/wishlist', label: 'Saved stays', icon: Heart },
  { href: '/gift-cards', label: 'Gift cards', icon: Gift },
];

interface AccountShellProps {
  title: string;
  subtitle?: string;
  allowPublic?: boolean;
  children: ReactNode;
}

export function AccountShell({ title, subtitle, allowPublic = false, children }: AccountShellProps) {
  const pathname = usePathname();
  const { user, authReady, signOut } = useAuth();

  return (
    <section className="lgh-container py-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--color-ink)] sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{subtitle}</p>}
        </div>
        {user && (
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3.5 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
        <aside
          aria-label="Account sections"
          className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto overscroll-y-contain"
        >
          <nav className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {ACCOUNT_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = pathname === tab.href || (tab.href !== '/account' && pathname.startsWith(`${tab.href}/`));
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`lgh-interactive inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-lg border px-3.5 text-sm font-semibold transition-colors ${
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

        <div>
          {!authReady && !allowPublic ? (
            <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-sm text-[var(--color-ink-muted)]">
              Checking your session...
            </div>
          ) : !user && !allowPublic ? (
            <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Sign in to view your account</h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                Use your email and a 6-digit one-time code to access bookings, wallet credit, rewards, and saved stays.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href={`/signin?redirect=${encodeURIComponent(pathname || '/account')}`}
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
                >
                  Sign in with Email OTP
                </Link>
                <Link
                  href={`/signin?mode=signup&redirect=${encodeURIComponent(pathname || '/account')}`}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-5 text-sm font-semibold text-[var(--color-ink)]"
                >
                  Create account
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </section>
  );
}
