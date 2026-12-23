'use client';

import type { WishlistItem } from '@letgethome/types';
import { MapPin, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AccountShell } from '../../components/account/AccountShell';
import { DemoImage } from '../../components/shared/DemoImage';
import { fetchWishlist, removeFromWishlist } from '../../lib/account-api';
import { useAuth } from '../../lib/auth-store';

export default function WishlistPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWishlist = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      setItems(await fetchWishlist(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load saved stays.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadWishlist();
  }, [loadWishlist]);

  async function handleRemove(propertyId: string) {
    if (!accessToken) return;
    try {
      await removeFromWishlist(propertyId, accessToken);
      setItems((prev) => prev.filter((item) => item.propertyId !== propertyId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove stay.');
    }
  }

  return (
    <AccountShell title="Saved stays" subtitle="Shortlisted properties ready for your next hourly or daily booking.">
      <div className="space-y-5">
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadWishlist()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-[var(--color-ink-muted)]">Loading saved stays...</p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center">
            <p className="text-sm text-[var(--color-ink-muted)]">You have not saved any stays yet.</p>
            <Link
              href="/stays"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
            >
              Browse stays
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.propertyId}
                className="overflow-hidden rounded-xl border border-[var(--color-card-border)] bg-white"
              >
                <div className="relative h-44 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8]">
                  <DemoImage
                    src={item.property.coverPhotoUrl}
                    alt={item.property.name}
                    className="h-full w-full object-cover"
                  />
                  {item.property.verified && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold shadow-xs">
                      <img src="/brand/badge.png" alt="Verified property" className="h-4 w-4 object-contain" />
                      Verified
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h2 className="text-base font-bold text-[var(--color-ink)]">{item.property.name}</h2>
                  <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-ink-muted)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                    <span>{item.property.areaName}, {item.property.cityName}</span>
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Link
                      href={`/stays/${item.property.id}`}
                      className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white"
                    >
                      View &amp; book
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleRemove(item.propertyId)}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--color-input-border)] px-3 text-xs font-medium text-[var(--color-ink-muted)] hover:border-red-300 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AccountShell>
  );
}
