'use client';

import type { OwnerBookingItem, OwnerPropertySummary } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import {
  completeOwnerBooking,
  fetchOwnerBookings,
  fetchOwnerProperties,
} from '../../../lib/owner-api';

export default function OwnerBookingsPage() {
  const { accessToken, user } = useAuth();
  const [bookings, setBookings] = useState<OwnerBookingItem[]>([]);
  const [properties, setProperties] = useState<OwnerPropertySummary[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    setError('');
    try {
      const [bks, props] = await Promise.all([
        fetchOwnerBookings(accessToken, {
          status: statusFilter || undefined,
          propertyId: propertyId || undefined,
          q: searchQ || undefined,
        }),
        fetchOwnerProperties(accessToken),
      ]);
      setBookings(bks);
      setProperties(props);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bookings.');
    }
  }, [accessToken, propertyId, searchQ, statusFilter, user?.ownerStatus]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleComplete(bookingId: string) {
    if (!accessToken) return;
    setBusyId(bookingId);
    setError('');
    try {
      await completeOwnerBooking(bookingId, accessToken);
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark booking completed.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <OwnerShell title="Property bookings" subtitle="Filter reservations, view masked guest contact details, and mark stays completed.">
      <div className="space-y-4">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4 sm:grid-cols-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by booking status"
            className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold"
          >
            <option value="">All statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="HELD">Held</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            aria-label="Filter by property"
            className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold"
          >
            <option value="">All properties</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <input
            type="search"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search reference or guest name"
            aria-label="Search reference or guest name"
            className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs sm:col-span-2"
          />
        </div>

        {bookings.length === 0 ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            {statusFilter || propertyId || searchQ
              ? 'No bookings match the selected filters.'
              : 'No bookings for your properties yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--color-card-border)] bg-white">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[var(--color-cream-page)] text-xs font-bold uppercase text-[var(--color-ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Property &amp; Room</th>
                  <th className="px-4 py-3">Guest (masked)</th>
                  <th className="px-4 py-3">Window</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id} className="border-t border-[var(--color-divider)]">
                    <td className="px-4 py-3 font-bold text-[var(--color-brand-orange)]">{b.referenceCode}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{b.propertyName}</p>
                      <p className="text-xs text-[var(--color-ink-muted)]">{b.roomName} · {b.bookingType}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold">{b.guestName}</p>
                      <p className="text-[var(--color-ink-muted)]">{b.guestEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--color-ink-muted)]">
                      {new Date(b.startAt).toLocaleString()} → {new Date(b.endAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-bold">₹{(b.totalAmountPaise / 100).toFixed(2)}</td>
                    <td className="px-4 py-3 text-xs font-bold">{b.status}</td>
                    <td className="px-4 py-3 text-right">
                      {b.status === 'CONFIRMED' ? (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handleComplete(b.id)}
                          className="rounded-lg bg-[var(--color-dark-panel)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                        >
                          {busyId === b.id ? 'Saving...' : 'Mark completed'}
                        </button>
                      ) : (
                        <span className="text-xs text-[var(--color-ink-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </OwnerShell>
  );
}
