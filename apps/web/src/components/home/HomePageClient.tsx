'use client';

import type { PropertySummaryResponse } from '@letgethome/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CityExploreSection } from './CityExploreSection';
import { CityStaysSection } from './CityStaysSection';
import { FeaturedStays } from './FeaturedStays';
import { HeroSearch, type SearchSubmitParams } from './HeroSearch';
import { PopularRewardsSection } from './PopularRewardsSection';
import { TrustOffersSection } from './TrustOffersSection';
import {
  fetchActiveCoupons,
  fetchCollections,
  fetchFeaturedStays,
  fetchSearchStays,
  type ActiveCouponItem,
  type CollectionItemResponse,
} from '../../lib/api-client';
import type { InitialHomeData } from '../../lib/server-api';

const MAX_AUTO_RETRIES = 10;
const AUTO_RETRY_DELAY_MS = 3000;

function pickDiverseFeatured(items: PropertySummaryResponse[]): PropertySummaryResponse[] {
  const picked: PropertySummaryResponse[] = [];
  const seenCities = new Set<string>();
  for (const item of items) {
    const cityKey = item.cityName.toLowerCase();
    if (!seenCities.has(cityKey)) {
      picked.push(item);
      seenCities.add(cityKey);
    }
    if (picked.length === 3) break;
  }
  for (const item of items) {
    if (picked.length === 3) break;
    if (!picked.some((p) => p.id === item.id)) picked.push(item);
  }
  return picked;
}

export function HomePageClient({ initialData }: { initialData: InitialHomeData }) {
  const hasInitialStays = initialData.ok;
  const [allStays, setAllStays] = useState<PropertySummaryResponse[]>(initialData.stays);
  const [featuredStays, setFeaturedStays] = useState<Array<PropertySummaryResponse & { distanceKm?: number | null }>>(
    () => (hasInitialStays ? pickDiverseFeatured(initialData.stays) : []),
  );
  const [staysHeading, setStaysHeading] = useState('Featured stays');
  const [featuredViewMoreHref, setFeaturedViewMoreHref] = useState('/stays');
  const [staysLoading, setStaysLoading] = useState(!hasInitialStays);
  const [staysError, setStaysError] = useState('');
  const [coupons, setCoupons] = useState<ActiveCouponItem[]>(initialData.coupons);
  const [couponsLoading, setCouponsLoading] = useState(!hasInitialStays);
  const [couponsError, setCouponsError] = useState(false);
  const [collections, setCollections] = useState<CollectionItemResponse[]>(initialData.collections);
  const [nearMeLoading, setNearMeLoading] = useState(false);

  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const loadInitial = useCallback(async (attempt = 0) => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setStaysLoading(true);
    setStaysError('');
    if (attempt === 0) setCouponsLoading(true);
    setCouponsError(false);

    const [propsRes, couponsRes, colsRes] = await Promise.allSettled([
      fetchFeaturedStays(undefined, 12),
      fetchActiveCoupons(),
      fetchCollections(),
    ]);
    if (!mountedRef.current) return;

    if (couponsRes.status === 'fulfilled') {
      setCoupons(couponsRes.value);
      setCouponsLoading(false);
    } else if (propsRes.status === 'fulfilled' || attempt >= MAX_AUTO_RETRIES) {
      setCouponsError(true);
      setCouponsLoading(false);
    }
    if (colsRes.status === 'fulfilled') {
      setCollections(colsRes.value);
    }

    if (propsRes.status === 'fulfilled') {
      setAllStays(propsRes.value.items);
      setFeaturedStays(pickDiverseFeatured(propsRes.value.items));
      setStaysHeading('Featured stays');
      setFeaturedViewMoreHref('/stays');
      setStaysLoading(false);
      return;
    }

    if (attempt < MAX_AUTO_RETRIES) {
      retryTimerRef.current = setTimeout(() => {
        if (mountedRef.current) void loadInitial(attempt + 1);
      }, AUTO_RETRY_DELAY_MS);
      return;
    }

    if (couponsRes.status === 'rejected') {
      setCouponsError(true);
      setCouponsLoading(false);
    }
    setStaysError('Backend is not reachable right now. Start the API server and retry.');
    setStaysLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!hasInitialStays) {
      void loadInitial(0);
    }
    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [hasInitialStays, loadInitial]);

  async function handleNearMe(params: SearchSubmitParams) {
    setNearMeLoading(true);
    setStaysLoading(true);
    setStaysError('');
    try {
      const res = await fetchSearchStays({
        type: params.type,
        guests: params.guests,
        lat: params.lat,
        lng: params.lng,
        sort: 'nearest',
        limit: 9,
      });
      setFeaturedStays(res.items.slice(0, 3));
      setStaysHeading('Stays near you');
      setFeaturedViewMoreHref(`/stays?type=${params.type}&lat=${params.lat}&lng=${params.lng}&sort=nearest`);
    } catch {
      setStaysError('Near me search failed. Please retry.');
    } finally {
      setStaysLoading(false);
      setNearMeLoading(false);
    }
  }

  async function handleCitySelect(citySlug: string) {
    setStaysLoading(true);
    setStaysError('');
    try {
      const res = await fetchFeaturedStays(citySlug || undefined, 9);
      const cityTitle = citySlug ? citySlug.charAt(0).toUpperCase() + citySlug.slice(1) : '';
      setFeaturedStays(res.items.slice(0, 3));
      setStaysHeading(cityTitle ? `Stays in ${cityTitle}` : 'Featured stays');
      setFeaturedViewMoreHref(cityTitle ? `/stays?q=${encodeURIComponent(cityTitle)}` : '/stays');
      document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth' });
    } catch {
      setStaysError('Could not load city stays. Please retry.');
    } finally {
      setStaysLoading(false);
    }
  }

  const lastCityIds = useMemo(
    () => allStays.filter((s) => s.cityName.toLowerCase() === 'kollam').slice(0, 3).map((s) => s.id),
    [allStays],
  );

  return (
    <>
      <HeroSearch onNearMe={handleNearMe} nearMeLoading={nearMeLoading} />
      <TrustOffersSection coupons={coupons} couponsLoading={couponsLoading} couponsError={couponsError} />
      <FeaturedStays
        stays={featuredStays}
        loading={staysLoading}
        error={staysError}
        heading={staysHeading}
        viewMoreHref={featuredViewMoreHref}
        onRetry={() => void loadInitial(0)}
      />
      <CityExploreSection onSelectCity={handleCitySelect} />
      <CityStaysSection stays={allStays} loading={staysLoading} />
      <PopularRewardsSection
        stays={allStays}
        collections={collections}
        excludedTopIds={lastCityIds}
        onSelectCity={handleCitySelect}
      />
    </>
  );
}
