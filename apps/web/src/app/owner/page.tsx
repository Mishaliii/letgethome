'use client';

import type {
  OwnerBookingItem,
  OwnerLedgerResponse,
  OwnerPropertySummary,
} from '@letgethome/types';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../components/owner/OwnerShell';
import { useAuth } from '../../lib/auth-store';
import {
  fetchOwnerBookings,
  fetchOwnerLedger,
  fetchOwnerProperties,
} from '../../lib/owner-api';

function formatInr(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function OwnerDashboardPage() {
  const { accessToken, user } = useAuth();
  const [properties, setProperties] = useState<OwnerPropertySummary[]>([]);
  const [bookings, setBookings] = useState<OwnerBookingItem[]>([]);
  const [ledger, setLedger] = useState<OwnerLedgerResponse | null>(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    setError('');
    try {
      const [props, bks, ldg] = await Promise.all([
        fetchOwnerProperties(accessToken),
        fetchOwnerBookings(accessToken),
        fetchOwnerLedger(accessToken),
      ]);
      setProperties(props);
      setBookings(bks);
      setLedger(ldg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load owner dashboard.');
    }
  }, [accessToken, user?.ownerStatus]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const activeCount = properties.filter((p) => p.status === 'ACTIVE').length;
  const pendingCount = properties.filter((p) => p.status === 'PENDING_REVIEW').length;
  const upcomingCount = bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'HELD').length;

  return (
    <OwnerShell title="Owner dashboard" subtitle="Monitor stays, reservations, and earnings across your properties.">
      <div className="space-y-6">
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadDashboard()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Active stays</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{activeCount}</p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Pending review</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-brand-orange)]">{pendingCount}</p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Upcoming bookings</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{upcomingCount}</p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Net ledger balance</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-brand-orange)]">
              {formatInr(ledger?.netBalancePaise ?? 0)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href="/owner/properties" className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white">
            Manage properties
          </Link>
          <Link href="/owner/bookings" className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-5 text-sm font-semibold text-[var(--color-ink)]">
            View bookings
          </Link>
          <Link href="/owner/earnings" className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-5 text-sm font-semibold text-[var(--color-ink)]">
            Download statements
          </Link>
        </div>
      </div>
    </OwnerShell>
  );
}
