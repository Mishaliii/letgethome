'use client';

import type { CatalogMetaResponse, SearchStayItem } from '@letgethome/types';
import { SlidersHorizontal, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { fetchCatalogMeta, fetchSearchStays } from '../../lib/api-client';
import { FilterDrawer } from './FilterDrawer';
import { FilterSidebar } from './FilterSidebar';
import { NearbyAndRecentStays } from './NearbyAndRecentStays';
import {
  buildStaysFilterChips,
  parseStaysSearchParams,
  restoreStaysScrollPosition,
  toSearchUrlPatch,
} from './stays-filter-chips';
import { StayResultCard } from './StayResultCard';
import { StaysPagination } from './StaysPagination';
import { StaysSearchBar } from './StaysSearchBar';

const PAGE_SIZE = 4;

export function StaysSearchClient() {
  const router = useRouter();
  const sp = useSearchParams();

  const {
    q, type, date, startTime, hours, checkIn, checkOut, guests,
    propertyType, verifiedOnly, starClass, minRating, minBedrooms,
    minPricePaise, maxPricePaise, amenitiesStr, selectedAmenities,
    sort, page, lat, lng,
  } = parseStaysSearchParams(sp);

  const [draftQ, setDraftQ] = useState(q);
  const [stays, setStays] = useState<SearchStayItem[]>([]);
  const [nearby, setNearby] = useState<SearchStayItem[]>([]);
  const [amenityCatalog, setAmenityCatalog] = useState<CatalogMetaResponse['amenities']>([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraftQ(q);
  }, [q]);

  useEffect(() => {
    fetchCatalogMeta()
      .then((m) => setAmenityCatalog(m.amenities))
      .catch(() => {});
  }, []);

  const updateUrl = useCallback(
    (
      patch: Record<string, string | number | boolean | undefined>,
      resetPage = true,
      historyMode: 'replace' | 'push' = 'replace',
    ) => {
      const next = new URLSearchParams(sp.toString());
      next.delete('city');
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === '' || v === false) next.delete(k);
        else next.set(k, String(v));
      }
      if (resetPage) next.delete('page');
      const qs = next.toString();
      const target = qs ? `/stays?${qs}` : '/stays';
      if (historyMode === 'push') {
        router.push(target, { scroll: true });
      } else {
        router.replace(target, { scroll: false });
      }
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
          starClass: starClass !== '' ? Number(starClass) : undefined,
          minRating: minRating !== '' ? Number(minRating) : undefined,
          minBedrooms: minBedrooms !== '' ? Number(minBedrooms) : undefined,
          minPricePaise: minPricePaise || undefined,
          maxPricePaise: maxPricePaise || undefined,
          amenities: amenitiesStr || undefined,
          lat,
          lng,
          sort,
          page,
          limit: PAGE_SIZE,
        }),
        fetchSearchStays({ type, lat: lat ?? 9.9312, lng: lng ?? 76.2673, sort: 'nearest', limit: 3 }),
      ]);

      if (res.status === 'fulfilled') {
        setStays(res.value.items);
        setTotal(res.value.total);
      } else {
        setError('Could not load stays from the backend. Please retry.');
      }
      if (nearbyRes.status === 'fulfilled') setNearby(nearbyRes.value.items);
    } finally {
      setLoading(false);
    }
  }, [
    amenitiesStr, checkIn, checkOut, date, guests, hours, lat, lng,
    maxPricePaise, minBedrooms, minPricePaise, minRating, page, propertyType,
    q, sort, starClass, startTime, type, verifiedOnly,
  ]);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  useEffect(() => {
    if (!loading && stays.length > 0) restoreStaysScrollPosition();
  }, [loading, stays.length]);

  const chips = buildStaysFilterChips(
    {
      q,
      propertyType,
      verifiedOnly,
      starClass,
      minRating,
      minBedrooms,
      minPricePaise,
      maxPricePaise,
      selectedAmenities,
    },
    (patch) => updateUrl(patch),
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentQs = sp.toString();
  const sharedSidebarProps = {
    propertyType,
    verifiedOnly,
    starClass,
    minRating,
    minBedrooms,
    minPriceRupees: minPricePaise ? String(Math.round(Number(minPricePaise) / 100)) : '',
    maxPriceRupees: maxPricePaise ? String(Math.round(Number(maxPricePaise) / 100)) : '',
    selectedAmenities,
    amenityCatalog,
    onChange: (patch: Parameters<typeof toSearchUrlPatch>[0]) => updateUrl(toSearchUrlPatch(patch)),
  };

  return (
    <div className="lgh-container py-6">
      <StaysSearchBar
        type={type}
        draftQ={draftQ}
        guests={guests}
        onDraftQChange={setDraftQ}
        onTypeChange={(nextType) => updateUrl({ type: nextType })}
        onGuestsChange={(nextGuests) => updateUrl({ guests: nextGuests })}
        onSubmitSearch={() => updateUrl({ q: draftQ.trim() || undefined })}
        onNearMeCoords={(nextLat, nextLng) =>
          updateUrl({ lat: nextLat.toFixed(4), lng: nextLng.toFixed(4), sort: 'nearest', q: '' })
        }
        onNearMeFallbackCity={(city) => updateUrl({ q: city, lat: undefined, lng: undefined, sort: 'featured' })}
      />

      <div className="mt-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          aria-expanded={mobileFiltersOpen}
          className="lgh-interactive inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-sm font-semibold text-[var(--color-ink)]"
        >
          <SlidersHorizontal className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <span>Filters</span>
        </button>
      </div>

      <FilterDrawer open={mobileFiltersOpen} onClose={() => setMobileFiltersOpen(false)} totalCount={total}>
        <FilterSidebar
          {...sharedSidebarProps}
          sticky={false}
          onClearAll={() => {
            setMobileFiltersOpen(false);
            router.replace(`/stays?type=${type}`);
          }}
        />
      </FilterDrawer>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="hidden lg:col-span-1 lg:block lg:self-start">
          <FilterSidebar
            {...sharedSidebarProps}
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
                <button type="button" onClick={() => void loadResults()} className="min-h-[40px] rounded-lg bg-red-700 px-4 text-xs font-semibold text-white">
                  Retry
                </button>
              </div>
            ) : stays.length === 0 ? (
              <div className="lgh-fade-in rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center">
                <p className="text-sm font-medium text-[var(--color-ink)]">No stays matched those filters.</p>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)]">Try clearing filters or switching Hourly / Daily mode.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => router.replace(`/stays?type=${type}`)}
                    className="lgh-interactive min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white"
                  >
                    Clear all filters
                  </button>
                  <button
                    type="button"
                    onClick={() => updateUrl({ type: type === 'HOURLY' ? 'DAILY' : 'HOURLY' })}
                    className="lgh-interactive min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Switch to {type === 'HOURLY' ? 'Daily' : 'Hourly'} stays
                  </button>
                </div>
              </div>
            ) : (
              <div className="lgh-fade-in space-y-4">
                {stays.map((stay, idx) => (
                  <StayResultCard
                    key={stay.id}
                    stay={stay}
                    mode={type}
                    queryString={currentQs}
                    prefetchOnView={idx < 3}
                  />
                ))}
              </div>
            )}
          </div>

          {!loading && !error && (
            <StaysPagination
              page={page}
              totalPages={totalPages}
              onPageChange={(nextPage) => updateUrl({ page: nextPage }, false, 'push')}
            />
          )}

          <NearbyAndRecentStays nearby={nearby} recent={[]} />
        </div>
      </div>
    </div>
  );
}
