'use client';

import type { SearchStayItem } from '@letgethome/types';
import { LocateFixed, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { fetchSearchStays } from '../../lib/api-client';
import { DemoImage } from '../shared/DemoImage';
import { FilterSidebar } from './FilterSidebar';
import { StayResultCard } from './StayResultCard';

const PAGE_SIZE = 6;

export function StaysSearchClient() {
  const router = useRouter();
  const sp = useSearchParams();

  const q = sp.get('q') ?? sp.get('city') ?? '';
  const type = (sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY') as 'HOURLY' | 'DAILY';
  const date = sp.get('date') ?? '';
  const startTime = sp.get('startTime') ?? '14:00';
  const hours = Number(sp.get('hours') ?? 3) || 3;
  const checkIn = sp.get('checkIn') ?? '';
  const checkOut = sp.get('checkOut') ?? '';
  const guests = Number(sp.get('guests') ?? 2) || 2;
  const propertyType = sp.get('propertyType') ?? '';
  const verifiedOnly = sp.get('verifiedOnly') === 'true';
  const minPricePaise = sp.get('minPricePaise') ?? '';
  const maxPricePaise = sp.get('maxPricePaise') ?? '';
  const amenitiesStr = sp.get('amenities') ?? '';
  const selectedAmenities = amenitiesStr ? amenitiesStr.split(',').filter(Boolean) : [];
  const sort = sp.get('sort') ?? (sp.get('lat') ? 'nearest' : 'featured');
  const page = Math.max(1, Number(sp.get('page') ?? 1) || 1);
  const lat = sp.get('lat') ? Number(sp.get('lat')) : undefined;
  const lng = sp.get('lng') ? Number(sp.get('lng')) : undefined;

  const [draftQ, setDraftQ] = useState(q);
  const [stays, setStays] = useState<SearchStayItem[]>([]);
  const [nearby, setNearby] = useState<SearchStayItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraftQ(q);
  }, [q]);

  const updateUrl = useCallback(
    (patch: Record<string, string | number | boolean | undefined>, resetPage = true) => {
      const next = new URLSearchParams(sp.toString());
      next.delete('city');
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === '' || v === false) next.delete(k);
        else next.set(k, String(v));
      }
      if (resetPage) next.delete('page');
      const qs = next.toString();
      router.replace(qs ? `/stays?${qs}` : '/stays');
    },
    [router, sp],
  );

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const startAtIso =
        type === 'HOURLY' && date ? new Date(`${date}T${startTime || '14:00'}:00+05:30`).toISOString() : undefined;

      const [res, nearbyRes] = await Promise.allSettled([
        fetchSearchStays({
          q: q || undefined,
          type,
          startAt: startAtIso,
          hours: type === 'HOURLY' && startAtIso ? hours : undefined,
          checkInDate: type === 'DAILY' && checkIn ? checkIn : undefined,
          checkOutDate: type === 'DAILY' && checkOut ? checkOut : undefined,
          guests,
          propertyType: propertyType || undefined,
          verifiedOnly: verifiedOnly || undefined,
          minPricePaise: minPricePaise || undefined,
          maxPricePaise: maxPricePaise || undefined,
          amenities: amenitiesStr || undefined,
          lat,
          lng,
          sort,
          page,
          limit: PAGE_SIZE,
        }),
        fetchSearchStays({
          type,
          lat: lat ?? 9.9312,
          lng: lng ?? 76.2673,
          sort: 'nearest',
          limit: 3,
        }),
      ]);

      if (res.status === 'fulfilled') {
        setStays(res.value.items);
        setTotal(res.value.total);
      } else {
        setError('Could not load stays from the backend. Please retry.');
      }
      if (nearbyRes.status === 'fulfilled') {
        setNearby(nearbyRes.value.items);
      }
    } finally {
      setLoading(false);
    }
  }, [amenitiesStr, checkIn, checkOut, date, guests, hours, lat, lng, maxPricePaise, minPricePaise, page, propertyType, q, sort, startTime, type, verifiedOnly]);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  function handleNearMe() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      updateUrl({ lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4), sort: 'nearest', q: '' });
    });
  }

  const chips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (q) chips.push({ key: 'q', label: `Location: ${q}`, clear: () => updateUrl({ q: undefined }) });
  if (propertyType) chips.push({ key: 'type', label: propertyType, clear: () => updateUrl({ propertyType: undefined }) });
  if (verifiedOnly) chips.push({ key: 'ver', label: 'Verified only', clear: () => updateUrl({ verifiedOnly: false }) });
  if (minPricePaise) chips.push({ key: 'min', label: `Min ₹${Math.round(Number(minPricePaise) / 100)}`, clear: () => updateUrl({ minPricePaise: undefined }) });
  if (maxPricePaise) chips.push({ key: 'max', label: `Max ₹${Math.round(Number(maxPricePaise) / 100)}`, clear: () => updateUrl({ maxPricePaise: undefined }) });
  for (const code of selectedAmenities) {
    chips.push({
      key: `am-${code}`,
      label: `Amenity: ${code}`,
      clear: () => updateUrl({ amenities: selectedAmenities.filter((a) => a !== code).join(',') || undefined }),
    });
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentQs = sp.toString();

  return (
    <div className="lgh-container py-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateUrl({ q: draftQ.trim() || undefined });
        }}
        className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-full bg-white p-1">
            {(['HOURLY', 'DAILY'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => updateUrl({ type: t })}
                className={`min-h-[40px] rounded-full px-4 text-xs font-bold ${
                  type === t ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
                }`}
              >
                {t === 'HOURLY' ? 'Hourly' : 'Daily'}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={draftQ}
            onChange={(e) => setDraftQ(e.target.value)}
            placeholder="City or area (Kochi, Trivandrum, Kollam)"
            aria-label="City or area"
            className="min-h-[44px] min-w-[200px] flex-1 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          />

          <select
            value={guests}
            onChange={(e) => updateUrl({ guests: Number(e.target.value) })}
            aria-label="Guests"
            className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          >
            <option value={1}>1 guest</option>
            <option value={2}>2 guests</option>
            <option value={4}>4 guests</option>
          </select>

          <button
            type="button"
            onClick={handleNearMe}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3.5 text-sm font-medium hover:border-[var(--color-brand-orange)]"
          >
            <LocateFixed className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>Near me</span>
          </button>

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Search</span>
          </button>
        </div>
      </form>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <FilterSidebar
            propertyType={propertyType}
            verifiedOnly={verifiedOnly}
            minPriceRupees={minPricePaise ? String(Math.round(Number(minPricePaise) / 100)) : ''}
            maxPriceRupees={maxPricePaise ? String(Math.round(Number(maxPricePaise) / 100)) : ''}
            selectedAmenities={selectedAmenities}
            onChange={(patch) =>
              updateUrl({
                ...(patch.propertyType !== undefined ? { propertyType: patch.propertyType || undefined } : {}),
                ...(patch.verifiedOnly !== undefined ? { verifiedOnly: patch.verifiedOnly } : {}),
                ...(patch.minPriceRupees !== undefined
                  ? { minPricePaise: patch.minPriceRupees ? Number(patch.minPriceRupees) * 100 : undefined }
                  : {}),
                ...(patch.maxPriceRupees !== undefined
                  ? { maxPricePaise: patch.maxPriceRupees ? Number(patch.maxPriceRupees) * 100 : undefined }
                  : {}),
                ...(patch.amenities !== undefined ? { amenities: patch.amenities.join(',') || undefined } : {}),
              })
            }
            onClearAll={() => router.replace(`/stays?type=${type}`)}
          />
        </div>

        <div className="lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">
                {q ? `Stays in ${q}` : lat ? 'Stays near you' : 'Available Stays'}
              </h1>
              {!loading && !error && total > 0 && (
                <p className="text-sm text-[var(--color-ink-muted)]">{total} stays found</p>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm">
              <span className="text-[var(--color-ink-muted)]">Sort:</span>
              <select
                value={sort}
                onChange={(e) => updateUrl({ sort: e.target.value })}
                aria-label="Sort results"
                className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="nearest">Nearest</option>
              </select>
            </label>
          </div>

          {chips.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={c.clear}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--color-cream-chip)] px-3 text-xs font-semibold text-[var(--color-ink)]"
                >
                  <span>{c.label}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          <div className="mt-5 space-y-4">
            {loading ? (
              [1, 2, 3].map((n) => <div key={n} className="h-44 animate-pulse rounded-[10px] bg-[var(--color-cream-page)]" />)
            ) : error ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadResults()}
                  className="min-h-[40px] rounded-lg bg-red-700 px-4 text-xs font-semibold text-white"
                >
                  Retry
                </button>
              </div>
            ) : stays.length === 0 ? (
              <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center text-sm text-[var(--color-ink-muted)]">
                No stays matched those filters. Try clearing a filter chip or switching Hourly/Daily.
              </div>
            ) : (
              stays.map((stay) => <StayResultCard key={stay.id} stay={stay} mode={type} queryString={currentQs} />)
            )}
          </div>

          {!loading && !error && totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between border-t border-[var(--color-divider)] pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateUrl({ page: page - 1 }, false)}
                className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] px-4 text-sm font-medium disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-[var(--color-ink-muted)]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => updateUrl({ page: page + 1 }, false)}
                className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] px-4 text-sm font-medium disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}

          {nearby.length > 0 && (
            <section className="mt-10 border-t border-[var(--color-divider)] pt-8">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Stays nearby</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {nearby.map((n) => (
                  <Link
                    key={n.id}
                    href={`/stays/${n.id}`}
                    className="overflow-hidden rounded-[10px] border border-[var(--color-card-border)] bg-white hover:shadow-md"
                  >
                    <div className="relative h-32 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8]">
                      <DemoImage src={n.coverPhotoUrl} alt={n.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-bold text-[var(--color-ink)]">{n.name}</p>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        {n.areaName}, {n.cityName}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
