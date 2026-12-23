'use client';

import type { CatalogMetaResponse, SearchStayItem } from '@letgethome/types';
import { SlidersHorizontal, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { fetchCatalogMeta, fetchSearchStays } from '../../lib/api-client';
import { FilterSidebar } from './FilterSidebar';
import { NearbyAndRecentStays } from './NearbyAndRecentStays';
import { StayResultCard } from './StayResultCard';
import { StaysPagination } from './StaysPagination';
import { StaysSearchBar } from './StaysSearchBar';

const PAGE_SIZE = 4;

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
  const starClass = sp.get('starClass') ?? '';
  const minRating = sp.get('minRating') ?? '';
  const minBedrooms = sp.get('minBedrooms') ?? '';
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

  const chips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (q) chips.push({ key: 'q', label: `Location: ${q}`, clear: () => updateUrl({ q: undefined }) });
  if (propertyType) chips.push({ key: 'type', label: propertyType, clear: () => updateUrl({ propertyType: undefined }) });
  if (verifiedOnly) chips.push({ key: 'ver', label: 'Verified only', clear: () => updateUrl({ verifiedOnly: false }) });
  if (starClass) chips.push({ key: 'star', label: `${starClass}★`, clear: () => updateUrl({ starClass: undefined }) });
  if (minRating) chips.push({ key: 'rat', label: `${minRating}+ rating`, clear: () => updateUrl({ minRating: undefined }) });
  if (minBedrooms) chips.push({ key: 'bed', label: `${minBedrooms}+ bedrooms`, clear: () => updateUrl({ minBedrooms: undefined }) });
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
          onClick={() => setMobileFiltersOpen((prev) => !prev)}
          aria-expanded={mobileFiltersOpen}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-sm font-semibold text-[var(--color-ink)]"
        >
          <SlidersHorizontal className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <span>{mobileFiltersOpen ? 'Hide filters' : 'Filters'}</span>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:col-span-1 lg:block`}>
          <FilterSidebar
            propertyType={propertyType}
            verifiedOnly={verifiedOnly}
            starClass={starClass}
            minRating={minRating}
            minBedrooms={minBedrooms}
            minPriceRupees={minPricePaise ? String(Math.round(Number(minPricePaise) / 100)) : ''}
            maxPriceRupees={maxPricePaise ? String(Math.round(Number(maxPricePaise) / 100)) : ''}
            selectedAmenities={selectedAmenities}
            amenityCatalog={amenityCatalog}
            onChange={(patch) =>
              updateUrl({
                ...(patch.propertyType !== undefined ? { propertyType: patch.propertyType || undefined } : {}),
                ...(patch.verifiedOnly !== undefined ? { verifiedOnly: patch.verifiedOnly } : {}),
                ...(patch.starClass !== undefined ? { starClass: patch.starClass || undefined } : {}),
                ...(patch.minRating !== undefined ? { minRating: patch.minRating || undefined } : {}),
                ...(patch.minBedrooms !== undefined ? { minBedrooms: patch.minBedrooms || undefined } : {}),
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
                <button type="button" onClick={() => void loadResults()} className="min-h-[40px] rounded-lg bg-red-700 px-4 text-xs font-semibold text-white">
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

          {!loading && !error && (
            <StaysPagination
              page={page}
              totalPages={totalPages}
              onPageChange={(nextPage) => updateUrl({ page: nextPage }, false)}
            />
          )}

          <NearbyAndRecentStays nearby={nearby} recent={[]} />
        </div>
      </div>
    </div>
  );
}
