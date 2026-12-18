'use client';

import type { PropertySummaryResponse } from '@letgethome/types';
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setStaysLoading(true);
      setStaysError('');
      try {
        const [propsRes, couponsRes, colsRes] = await Promise.allSettled([
          fetchFeaturedStays(undefined, 6),
          fetchActiveCoupons(),
          fetchCollections(),
        ]);
        if (!active) return;

        if (propsRes.status === 'fulfilled') {
          setStays(propsRes.value.items);
        } else {
          setStaysError('Backend is not reachable right now. Start the API server and refresh.');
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
        if (active) setStaysLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  async function handleSearch(params: SearchSubmitParams) {
    const isNearMe = params.lat !== undefined && params.lng !== undefined;
    if (isNearMe) setNearMeLoading(true);
    setStaysLoading(true);
    setStaysError('');
    try {
      const res = await fetchSearchStays({
        q: params.q || undefined,
        type: params.type,
        guests: params.guests,
        lat: params.lat,
        lng: params.lng,
        sort: isNearMe ? 'nearest' : 'featured',
        limit: 6,
      });
      setStays(res.items);
      setStaysHeading(isNearMe ? 'Stays near you' : params.q ? `Stays in ${params.q}` : 'Featured stays');
    } catch {
      setStaysError('Search failed. Please try again.');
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
      setStaysHeading(citySlug ? `Stays in ${citySlug}` : 'Featured stays');
      document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth' });
    } catch {
      setStaysError('Unable to load stays for that city.');
    } finally {
      setStaysLoading(false);
    }
  }

  return (
    <main>
      <HeroSearch onSearch={handleSearch} nearMeLoading={nearMeLoading} />
      <TrustOffersSection coupons={coupons} couponsError={couponsError} />
      <FeaturedStays stays={stays} loading={staysLoading} error={staysError} heading={staysHeading} />
      <CityExploreSection onSelectCity={handleCitySelect} />
      <PopularRewardsSection collections={collections} onSelectCity={handleCitySelect} />
    </main>
  );
}
