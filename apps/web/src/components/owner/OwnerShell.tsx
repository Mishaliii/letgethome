'use client';

import type { OwnerOverviewResponse } from '@letgethome/types';
import {
  BedDouble,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  IndianRupee,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  PhoneCall,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { notFound, usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '../../lib/auth-store';
import { fetchOwnerOverview } from '../../lib/owner-api';
import { useSupport } from '../support/SupportContext';
import { OwnerStageBanner } from './OwnerStageBanner';

const OWNER_TABS = [
  { href: '/owner', label: 'Dashboard', icon: LayoutDashboard, requiresApproved: false },
  { href: '/owner/properties', label: 'Properties', icon: Building2, requiresApproved: true },
  { href: '/owner/rooms', label: 'Rooms & rates', icon: BedDouble, requiresApproved: true },
  { href: '/owner/calendar', label: 'Calendar', icon: CalendarDays, requiresApproved: true },
  { href: '/owner/bookings', label: 'Bookings', icon: Clock, requiresApproved: true },
  { href: '/owner/earnings', label: 'Earnings', icon: IndianRupee, requiresApproved: true },
  { href: '/owner/reviews', label: 'Reviews', icon: MessageSquare, requiresApproved: true },
  { href: '/owner/documents', label: 'Documents', icon: FileText, requiresApproved: false },
  { href: '/owner/profile', label: 'Profile', icon: UserRound, requiresApproved: false },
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
  const { user, accessToken, authReady, signOut } = useAuth();
  const { openCallbackModal } = useSupport();
  const [overview, setOverview] = useState<OwnerOverviewResponse | null>(null);

  const isOwner = user?.role === 'OWNER';
  const effectiveStatus = overview?.ownerStatus ?? user?.ownerStatus ?? 'PENDING';
  const isApproved = isOwner && effectiveStatus === 'APPROVED';
  const lockReason =
    effectiveStatus === 'SUSPENDED' ? 'Suspended' : 'Pending approval';

  useEffect(() => {
    if (!authReady || user) return;
    const qs = typeof window !== 'undefined' ? window.location.search : '';
    router.replace(`/signin?role=owner&redirect=${encodeURIComponent(`${pathname}${qs}`)}`);
  }, [authReady, pathname, router, user]);

  useEffect(() => {
    if (!isOwner || !accessToken) return;
    let active = true;
    void fetchOwnerOverview(accessToken)
      .then((res) => {
        if (active) setOverview(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [accessToken, isOwner, pathname]);

  if (!authReady || !user) return null;
  if (!isOwner) notFound();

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
            {user.name} · Account: {effectiveStatus}
          </span>
          {overview && (
            <span className="rounded-full bg-[var(--color-cream-chip)] px-3 py-1 text-xs font-semibold text-[var(--color-brand-orange)]">
              Stage: {overview.stage.replace(/_/g, ' ')}
            </span>
          )}
          <button
            type="button"
            onClick={() => openCallbackModal({ source: 'FOOTER', topic: 'Owner support request' })}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <PhoneCall className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>Support</span>
          </button>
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

      {subtitle && <p className="mb-4 text-sm text-[var(--color-ink-muted)]">{subtitle}</p>}
      {overview && <OwnerStageBanner overview={overview} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
        <aside
          aria-label="Owner panel sections"
          className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto overscroll-y-contain"
        >
          <nav className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {OWNER_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = pathname === tab.href;
              const locked = tab.requiresApproved && !isApproved;
              if (locked) {
                return (
                  <div
                    key={tab.href}
                    aria-disabled="true"
                    title={`${tab.label} is locked (${lockReason})`}
                    className="inline-flex min-h-[44px] shrink-0 cursor-not-allowed items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--color-card-border)] bg-[var(--color-cream-page)]/60 px-3.5 text-sm font-medium text-[var(--color-ink-muted)]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                      <span>{tab.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {lockReason}
                    </span>
                  </div>
                );
              }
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
          {isApproved || allowPending ? (
            children
          ) : (
            <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
              <p className="font-bold text-[var(--color-ink)]">
                This section unlocks once your partner account is approved.
              </p>
              <p className="mt-1 text-xs">
                {effectiveStatus === 'SUSPENDED'
                  ? 'Your account is currently suspended. Use Support above to request a callback from our partner team.'
                  : 'Complete your business profile and upload KYC documents in the meantime.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
