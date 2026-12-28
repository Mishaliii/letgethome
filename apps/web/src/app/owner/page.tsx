'use client';

import type { OwnerOverviewResponse } from '@letgethome/types';
import { Bell, CalendarCheck, PhoneCall } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { OwnerChecklistCard } from '../../components/owner/OwnerChecklistCard';
import { OwnerShell } from '../../components/owner/OwnerShell';
import { useSupport } from '../../components/support/SupportContext';
import { useAuth } from '../../lib/auth-store';
import { fetchOwnerOverview } from '../../lib/owner-api';

function formatInr(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function OwnerDashboardPage() {
  const { accessToken, user } = useAuth();
  const { openCallbackModal } = useSupport();
  const [overview, setOverview] = useState<OwnerOverviewResponse | null>(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!accessToken || user?.role !== 'OWNER') return;
    setError('');
    try {
      setOverview(await fetchOwnerOverview(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load owner dashboard.');
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const m = overview?.metrics;
  const isApproved = overview?.ownerStatus === 'APPROVED';

  return (
    <OwnerShell
      allowPending
      title="Owner dashboard"
      subtitle="Follow your onboarding steps, monitor check-ins, occupancy, and track earnings."
    >
      <div className="space-y-6">
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadDashboard()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        {overview && <OwnerChecklistCard items={overview.checklist} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Today check-ins / outs</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">
              {m?.todayCheckIns ?? 0} / {m?.todayCheckOuts ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Upcoming bookings</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{m?.upcomingBookings ?? 0}</p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">This month net earnings</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-brand-orange)]">
              {formatInr(m?.monthNetEarningsPaise ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Today occupancy</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{m?.occupancyPercent ?? 0}%</p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Pending actions</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-brand-orange)]">{m?.pendingActionsCount ?? 0}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-[var(--color-ink)]">
                <CalendarCheck className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
                Upcoming stays
              </h2>
              {isApproved && (
                <Link href="/owner/bookings" className="text-xs font-bold text-[var(--color-brand-orange)] hover:underline">
                  All bookings
                </Link>
              )}
            </div>
            {!overview || overview.upcomingList.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
                No upcoming bookings yet. Confirmed guest stays will appear here once your property is live.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {overview.upcomingList.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-divider)] px-3 py-2 text-xs">
                    <div>
                      <p className="font-bold text-[var(--color-ink)]">{b.referenceCode} · {b.propertyName}</p>
                      <p className="text-[var(--color-ink-muted)]">{b.guestName} · {b.roomName}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{formatInr(b.totalAmountPaise)}</p>
                      <p className="text-[var(--color-ink-muted)]">{new Date(b.startAt).toLocaleDateString()}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-[var(--color-ink)]">
              <Bell className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              Notifications &amp; pending actions
            </h2>
            {overview && overview.pendingActions.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {overview.pendingActions.map((pa) => (
                  <Link
                    key={pa.id}
                    href={pa.href}
                    className="block rounded-lg border border-[var(--color-offer-border)] bg-[var(--color-offer-fill)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
                  >
                    Action needed: {pa.label} →
                  </Link>
                ))}
              </div>
            )}
            {!overview || overview.notifications.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--color-ink-muted)]">No notifications yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {overview.notifications.slice(0, 4).map((n) => (
                  <li key={n.id} className="rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
                    <Link href={n.href} className="font-bold text-[var(--color-ink)] hover:underline">{n.title}</Link>
                    <p className="text-[var(--color-ink-muted)]">{n.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-5 py-4">
          <div className="text-sm">
            <p className="font-bold text-[var(--color-ink)]">Need help with onboarding, KYC, or payouts?</p>
            <p className="text-xs text-[var(--color-ink-muted)]">Request a callback from our partner support desk.</p>
          </div>
          <button
            type="button"
            onClick={() => openCallbackModal({ source: 'FOOTER', topic: 'Owner dashboard support' })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--color-dark-panel)] px-4 text-xs font-semibold text-white"
          >
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Request partner callback</span>
          </button>
        </div>
      </div>
    </OwnerShell>
  );
}
