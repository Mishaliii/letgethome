'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountShell } from '../../components/account/AccountShell';
import { DemoImage } from '../../components/shared/DemoImage';
import { fetchMyBookings, type GuestBookingItem } from '../../lib/account-api';
import { useAuth } from '../../lib/auth-store';

type BookingTab = 'UPCOMING' | 'PAST' | 'CANCELLED';

function formatInr(paise: number) {
  return `₹${Math.round(paise / 100)}`;
}

export default function MyBookingsPage() {
  const { accessToken } = useAuth();
  const [bookings, setBookings] = useState<GuestBookingItem[]>([]);
  const [tab, setTab] = useState<BookingTab>('UPCOMING');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      setBookings(await fetchMyBookings(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const filtered = useMemo(() => {
    if (tab === 'UPCOMING') return bookings.filter((b) => b.status === 'HELD' || b.status === 'CONFIRMED');
    if (tab === 'PAST') return bookings.filter((b) => b.status === 'COMPLETED' || b.status === 'NO_SHOW');
    return bookings.filter((b) => b.status === 'CANCELLED');
  }, [bookings, tab]);

  return (
    <AccountShell title="My bookings" subtitle="Track upcoming stays, past visits, cancellations, and invoices.">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Booking categories">
          {([
            ['UPCOMING', 'Upcoming'],
            ['PAST', 'Past'],
            ['CANCELLED', 'Cancelled'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-[42px] rounded-full px-5 text-sm font-semibold ${
                tab === key
                  ? 'bg-[var(--color-brand-orange)] text-white'
                  : 'border border-[var(--color-card-border)] bg-white text-[var(--color-ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadBookings()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            Loading your bookings...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center">
            <p className="text-sm text-[var(--color-ink-muted)]">No {tab.toLowerCase()} bookings found.</p>
            <Link
              href="/stays"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
            >
              Explore stays
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((b) => {
              const photoUrl = b.room.property.photos?.[0]?.url ?? null;
              return (
                <article
                  key={b.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[var(--color-card-border)] bg-white sm:flex-row"
                >
                  <div className="relative h-40 w-full shrink-0 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8] sm:h-auto sm:w-48">
                    <DemoImage
                      src={photoUrl}
                      alt={b.room.property.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase text-[var(--color-brand-orange)]">
                          {b.referenceCode} · {b.bookingType}
                        </p>
                        <h2 className="text-lg font-bold text-[var(--color-ink)]">{b.room.property.name}</h2>
                        <p className="text-xs text-[var(--color-ink-muted)]">
                          {b.room.name}
                          {b.room.property.city?.name ? ` · ${b.room.property.area?.name ?? ''}, ${b.room.property.city.name}` : ''}
                        </p>
                      </div>
                      <span className="rounded-full bg-[var(--color-cream-chip)] px-3 py-1 text-xs font-bold text-[var(--color-ink)]">
                        {b.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-divider)] pt-3">
                      <div className="text-xs text-[var(--color-ink-muted)]">
                        <span>{new Date(b.startAt).toLocaleString()}</span>
                        <span> → </span>
                        <span>{new Date(b.endAt).toLocaleString()}</span>
                        <span className="ml-3 font-bold text-[var(--color-ink)]">{formatInr(b.totalAmountPaise)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {b.status === 'COMPLETED' && !b.review && (
                          <Link
                            href={`/bookings/${b.id}#review`}
                            className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--color-brand-orange)] bg-white px-4 text-xs font-semibold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
                          >
                            Rate your stay
                          </Link>
                        )}
                        {b.status === 'COMPLETED' && b.review && (
                          <span className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--color-cream-chip)] px-3 text-xs font-bold text-[var(--color-ink)]">
                            Rated {b.review.rating}/5
                          </span>
                        )}
                        <Link
                          href={`/bookings/${b.id}`}
                          className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white"
                        >
                          Manage booking
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AccountShell>
  );
}
