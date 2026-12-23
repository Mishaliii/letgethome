'use client';

import type { PropertyReviewsResponse, PropertySummaryResponse } from '@letgethome/types';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchPropertyDetail,
  fetchPropertyReviews,
  fetchSimilarStays,
  type PropertyDetailResponse,
} from '../../lib/api-client';
import { CompactStayCard } from '../shared/CompactStayCard';
import { DetailHeaderBar } from './DetailHeaderBar';
import { DetailStickyTabs } from './DetailStickyTabs';
import { FaqAndMoreSection } from './FaqAndMoreSection';
import { FullAmenitiesSection } from './FullAmenitiesSection';
import { GuestScoreSummaryCard } from './GuestScoreSummaryCard';
import { HighlightsHostCard } from './HighlightsHostCard';
import { LocationSection } from './LocationSection';
import { PhotoGallery } from './PhotoGallery';
import { PoliciesAndNoteSection } from './PoliciesAndNoteSection';
import { ReviewsExplorerSection } from './ReviewsExplorerSection';
import { RoomSelectorSection } from './RoomSelectorSection';
import { SpacesAndFacilitiesSection } from './SpacesAndFacilitiesSection';
import { StickyQuoteCard } from './StickyQuoteCard';
import { ThingsToDoSection } from './ThingsToDoSection';

export function PropertyDetailClient({ propertyId }: { propertyId: string }) {
  const sp = useSearchParams();
  const [property, setProperty] = useState<PropertyDetailResponse | null>(null);
  const [reviews, setReviews] = useState<PropertyReviewsResponse | null>(null);
  const [similar, setSimilar] = useState<PropertySummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [selectedRatePlanId, setSelectedRatePlanId] = useState('');
  const [selectedMode, setSelectedMode] = useState<'HOURLY' | 'DAILY'>(
    sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY',
  );
  const [selectedHours, setSelectedHours] = useState<number>(Number(sp.get('hours') ?? 3) || 3);

  const loadProperty = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const prop = await fetchPropertyDetail(propertyId);
      setProperty(prop);
      const firstRoom = prop.rooms[0];
      if (firstRoom) {
        const initMode = sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY';
        const initPlan =
          firstRoom.ratePlans.find((rp) => rp.type === initMode) ?? firstRoom.ratePlans[0];
        setSelectedRoomId(firstRoom.id);
        setSelectedRatePlanId(initPlan?.id ?? '');
        if (initPlan) {
          setSelectedMode(initPlan.type);
          setSelectedHours(initPlan.slotHours ?? 3);
        }
      }
      const [revRes, simRes] = await Promise.allSettled([
        fetchPropertyReviews(propertyId, { limit: 4 }),
        fetchSimilarStays(propertyId),
      ]);
      if (revRes.status === 'fulfilled') setReviews(revRes.value);
      if (simRes.status === 'fulfilled') setSimilar(simRes.value);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load property details.');
    } finally {
      setLoading(false);
    }
  }, [propertyId, sp]);

  useEffect(() => {
    void loadProperty();
  }, [loadProperty]);

  function handleSelectRatePlan(roomId: string, ratePlanId: string, type: 'HOURLY' | 'DAILY', hours: number) {
    setSelectedRoomId(roomId);
    setSelectedRatePlanId(ratePlanId);
    setSelectedMode(type);
    setSelectedHours(hours);
  }

  if (loading) {
    return <div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading stay details...</div>;
  }

  if (error || !property) {
    return (
      <div className="lgh-container py-12">
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
          role="alert"
        >
          <span>{error || 'Property not found.'}</span>
          <button
            type="button"
            onClick={() => void loadProperty()}
            className="min-h-[40px] rounded-lg bg-red-700 px-4 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="lgh-container space-y-6 py-6">
      <DetailHeaderBar property={property} />
      <PhotoGallery photos={property.photos} propertyName={property.name} />
      <DetailStickyTabs />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <GuestScoreSummaryCard reviewSummary={property.reviewSummary} reviews={reviews} />
          <HighlightsHostCard property={property} />
          <SpacesAndFacilitiesSection property={property} />

          <RoomSelectorSection
            property={property}
            selectedRoomId={selectedRoomId}
            selectedRatePlanId={selectedRatePlanId}
            onSelectRatePlan={handleSelectRatePlan}
          />

          <ThingsToDoSection property={property} />
          <FaqAndMoreSection property={property} />
          <FullAmenitiesSection property={property} />
          <LocationSection property={property} />
          <PoliciesAndNoteSection property={property} />
          <ReviewsExplorerSection property={property} initialReviews={reviews} />

          {similar.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Similar stays nearby</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {similar.map((s) => (
                  <CompactStayCard key={s.id} stay={s} />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="lg:col-span-1">
          <StickyQuoteCard
            property={property}
            selectedRoomId={selectedRoomId}
            selectedRatePlanId={selectedRatePlanId}
            selectedMode={selectedMode}
            selectedHours={selectedHours}
            onSelectionChange={handleSelectRatePlan}
          />
        </div>
      </div>
    </div>
  );
}
