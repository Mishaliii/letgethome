'use client';

import {
  BedDouble,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { notFound, usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '../../lib/auth-store';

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
  const pathname = usePathname() || '/owner';
  const router = useRouter();
  const { user, authReady, signOut } = useAuth();

  const isOwner = user?.role === 'OWNER';
  const isApproved = isOwner && user?.ownerStatus === 'APPROVED';

  useEffect(() => {
    if (!authReady || user) return;
    const qs = typeof window !== 'undefined' ? window.location.search : '';
    const target = `${pathname}${qs}`;
    router.replace(`/signin?role=owner&redirect=${encodeURIComponent(target)}`);
  }, [authReady, pathname, router, user]);

  if (!authReady || !user) {
    return null;
  }

  if (!isOwner) {
    notFound();
  }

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
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[var(--color-ink)]">
            {user.name} · Account: {user.ownerStatus ?? 'PENDING'}
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {subtitle && <p className="mb-5 text-sm text-[var(--color-ink-muted)]">{subtitle}</p>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[230px_1fr]">
        <aside
          aria-label="Owner panel sections"
          className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto overscroll-y-contain"
        >
          <nav className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {OWNER_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`lgh-interactive inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold ${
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
    </section>
  );
}
