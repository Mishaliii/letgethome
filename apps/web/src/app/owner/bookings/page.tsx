'use client';

import type { OwnerBookingItem } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import { completeOwnerBooking, fetchOwnerBookings } from '../../../lib/owner-api';

export default function OwnerBookingsPage() {
  const { accessToken, user } = useAuth();
  const [bookings, setBookings] = useState<OwnerBookingItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    setError('');
    try {
      setBookings(await fetchOwnerBookings(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bookings.');
    }
  }, [accessToken, user?.ownerStatus]);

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
    <OwnerShell title="Property bookings" subtitle="Track guest check-ins and mark completed stays.">
      <div className="space-y-4">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}

        {bookings.length === 0 ? (
          <p className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            No bookings for your properties yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--color-card-border)] bg-white">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[var(--color-cream-page)] text-xs font-bold uppercase text-[var(--color-ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Property &amp; Room</th>
                  <th className="px-4 py-3">Guest</th>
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
