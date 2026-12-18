'use client';

import type { PropertySummaryResponse } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { CityExploreSection } from '../components/home/CityExploreSection';
import { FeaturedStays } from '../components/home/FeaturedStays';
import { HeroSearch, type SearchSubmitParams } from '../components/home/HeroSearch';
import { PopularRewardsSection } from '../components/home/PopularRewardsSection';
import { TrustOffersSection } from '../components/home/TrustOffersSection';
import {
  fetchActiveCoupons,
  fetchCollections,
  fetchFeaturedStays,
  fetchSearchStays,
  type ActiveCouponItem,
  type CollectionItemResponse,
} from '../lib/api-client';

export default function HomePage() {
  const [stays, setStays] = useState<Array<PropertySummaryResponse & { distanceKm?: number | null }>>([]);
  const [staysHeading, setStaysHeading] = useState('Featured stays');
  const [staysLoading, setStaysLoading] = useState(true);
  const [staysError, setStaysError] = useState('');
  const [coupons, setCoupons] = useState<ActiveCouponItem[]>([]);
  const [couponsError, setCouponsError] = useState(false);
  const [collections, setCollections] = useState<CollectionItemResponse[]>([]);
  const [nearMeLoading, setNearMeLoading] = useState(false);

  const loadInitial = useCallback(async () => {
    setStaysLoading(true);
    setStaysError('');
    setCouponsError(false);
    try {
      const [propsRes, couponsRes, colsRes] = await Promise.allSettled([
        fetchFeaturedStays(undefined, 12),
        fetchActiveCoupons(),
        fetchCollections(),
      ]);

      if (propsRes.status === 'fulfilled') {
        setStays(propsRes.value.items);
        setStaysHeading('Featured stays');
      } else {
        setStaysError('Backend is not reachable right now. Start the API server and retry.');
      }
      if (couponsRes.status === 'fulfilled') {
        setCoupons(couponsRes.value);
      } else {
        setCouponsError(true);
      }
      if (colsRes.status === 'fulfilled') {
        setCollections(colsRes.value);
      }
    } finally {
      setStaysLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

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
        limit: 6,
      });
      setStays(res.items);
      setStaysHeading('Stays near you');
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
      const res = await fetchFeaturedStays(citySlug || undefined, 6);
      setStays(res.items);
      setStaysHeading(citySlug ? `Stays in ${citySlug.charAt(0).toUpperCase() + citySlug.slice(1)}` : 'Featured stays');
      document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth' });
    } catch {
      setStaysError('Could not load city stays. Please retry.');
    } finally {
      setStaysLoading(false);
    }
  }

  return (
    <>
      <HeroSearch onNearMe={handleNearMe} nearMeLoading={nearMeLoading} />
      <TrustOffersSection coupons={coupons} couponsError={couponsError} />
      <FeaturedStays
        stays={stays}
        loading={staysLoading}
        error={staysError}
        heading={staysHeading}
        onRetry={() => void loadInitial()}
      />
      <CityExploreSection onSelectCity={handleCitySelect} />
      <PopularRewardsSection stays={stays} collections={collections} onSelectCity={handleCitySelect} />
    </>
  );
}
