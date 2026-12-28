'use client';

import type { AdminDashboardResponse } from '@letgethome/types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AdminProfileCard } from '../../components/admin/AdminProfileCard';
import { AdminShell } from '../../components/admin/AdminShell';
import { fetchAdminDashboard } from '../../lib/admin-api';
import { useAuth } from '../../lib/auth-store';

export default function AdminDashboardPage() {
  const { accessToken, user } = useAuth();
  const [stats, setStats] = useState<AdminDashboardResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    fetchAdminDashboard(accessToken)
      .then(setStats)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard KPIs.'));
  }, [accessToken, user?.role]);

  return (
    <AdminShell title="Admin overview" subtitle="Monitor today's bookings, revenue, pending approvals, and payouts.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Today&apos;s bookings</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{stats?.todayBookingsCount ?? '—'}</p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Today&apos;s revenue</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-brand-orange)]">
              ₹{stats ? (stats.todayRevenuePaise / 100).toFixed(0) : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Unsettled owner payout pool</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">
              ₹{stats ? (stats.unsettledPayoutPaise / 100).toFixed(0) : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Pending owners</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{stats?.pendingOwnersCount ?? '—'}</p>
            <Link href="/admin/approvals" className="mt-2 inline-block text-xs font-bold text-[var(--color-brand-orange)] hover:underline">
              Review owners &rarr;
            </Link>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Pending properties</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{stats?.pendingPropertiesCount ?? '—'}</p>
            <Link href="/admin/approvals" className="mt-2 inline-block text-xs font-bold text-[var(--color-brand-orange)] hover:underline">
              Review stays &rarr;
            </Link>
          </div>
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Open callbacks</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-ink)]">{stats?.pendingCallbacksCount ?? '—'}</p>
            <Link href="/admin/support" className="mt-2 inline-block text-xs font-bold text-[var(--color-brand-orange)] hover:underline">
              Open support queue &rarr;
            </Link>
          </div>
        </div>

        <AdminProfileCard />
      </div>
    </AdminShell>
  );
}
