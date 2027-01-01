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
  LogOut,
  MessageSquare,
  PhoneCall,
  UserRound,
} from 'lucide-react';
import { notFound, usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '../../lib/auth-store';
import { fetchOwnerOverview } from '../../lib/owner-api';
import { PortalAppShell } from '../layout/PortalAppShell';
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
  const { user, accessToken, authReady, sessionExpired, signOut } = useAuth();
  const { openCallbackModal } = useSupport();
  const [overview, setOverview] = useState<OwnerOverviewResponse | null>(null);

  const isOwner = user?.role === 'OWNER';
  const effectiveStatus = overview?.ownerStatus ?? user?.ownerStatus ?? 'PENDING';
  const isApproved = isOwner && effectiveStatus === 'APPROVED';
  const lockReason =
    effectiveStatus === 'REJECTED'
      ? 'Rejected'
      : effectiveStatus === 'SUSPENDED'
        ? 'Suspended'
        : 'Pending approval';

  useEffect(() => {
    if (!authReady || user || sessionExpired) return;
    const qs = typeof window !== 'undefined' ? window.location.search : '';
    router.replace(`/signin?role=owner&redirect=${encodeURIComponent(`${pathname}${qs}`)}`);
  }, [authReady, pathname, router, sessionExpired, user]);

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

  if (authReady && user && !isOwner) {
    notFound();
  }

  const headerBar = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-5 py-3.5">
      <div className="flex items-center gap-3">
        <img src="/brand/logo.png" alt="Let Get Home" className="h-9 w-auto object-contain" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-brand-orange)]">
            Partner Owner Panel
          </p>
          <h1 className="text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">{title}</h1>
        </div>
      </div>
      {user && (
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
      )}
    </div>
  );

  const navItems = OWNER_TABS.map((tab) => ({
    href: tab.href,
    label: tab.label,
    icon: tab.icon,
    locked: isOwner && tab.requiresApproved && !isApproved,
    lockReason,
  }));

  const showLoading = !authReady || (!user && !sessionExpired);

  return (
    <PortalAppShell
      headerBar={headerBar}
      subtitle={subtitle}
      bannerSlot={overview ? <OwnerStageBanner overview={overview} /> : undefined}
      navLabel="Owner panel sections"
      navItems={navItems}
      isLoading={showLoading}
      sessionExpired={sessionExpired}
      signInHref={`/signin?role=owner&redirect=${encodeURIComponent(pathname)}`}
    >
      <div className="space-y-5">
        {isApproved || allowPending ? (
          children
        ) : (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            <p className="font-bold text-[var(--color-ink)]">
              This section unlocks once your partner account is approved.
            </p>
            <p className="mt-1 text-xs">
              {effectiveStatus === 'REJECTED'
                ? 'Your owner application was rejected. Upload updated KYC documents to reopen review.'
                : effectiveStatus === 'SUSPENDED'
                  ? 'Your account is currently suspended. Use Support above to request a callback from our partner team.'
                  : 'Complete your business profile and upload KYC documents in the meantime.'}
            </p>
          </div>
        )}
      </div>
    </PortalAppShell>
  );
}
