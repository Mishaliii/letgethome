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
import { GuestScoreSummaryCard } from './GuestScoreSummaryCard';
import { HighlightsHostCard } from './HighlightsHostCard';
import { PhotoGallery } from './PhotoGallery';
import { RoomSelectorSection } from './RoomSelectorSection';
import { SpacesAndFacilitiesSection } from './SpacesAndFacilitiesSection';
import { StickyQuoteCard } from './StickyQuoteCard';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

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
        fetchPropertyReviews(propertyId),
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

          <section id="things-to-do" className="scroll-mt-36 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Things to do &amp; nearby</h2>
            {property.nearbyPlaces.length > 0 ? (
              <ul className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {property.nearbyPlaces.map((np) => (
                  <li key={np.id} className="flex items-center justify-between rounded-lg bg-white px-3 py-2">
                    <span className="font-semibold text-[var(--color-ink)]">{np.name}</span>
                    <span className="text-[var(--color-ink-muted)]">{np.distanceKm.toFixed(1)} km</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">Nearby attractions and travel services appear here.</p>
            )}
          </section>

          <FaqAndMoreSection property={property} />

          <section id="location" className="scroll-mt-36 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Location</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{property.addressLine}</p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Coordinates: {property.lat.toFixed(4)}, {property.lng.toFixed(4)}
            </p>
          </section>

          <section id="reviews" className="scroll-mt-36">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Guest reviews</h2>
            {!reviews || reviews.items.length === 0 ? (
              <p className="mt-2 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4 text-sm text-[var(--color-ink-muted)]">
                No guest reviews yet for this stay.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {reviews.items.map((rev) => (
                  <div key={rev.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--color-ink)]">{rev.guestName}</span>
                      <span className="font-semibold text-[var(--color-brand-orange)]">{rev.rating} / 5</span>
                    </div>
                    {rev.comment && <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">{rev.comment}</p>}
                    {rev.ownerReply && (
                      <p className="mt-2 rounded bg-[var(--color-cream-page)] p-2.5 text-xs text-[var(--color-ink)]">
                        Owner reply: {rev.ownerReply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section id="policies" className="scroll-mt-36 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-offer-fill)] p-5">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              Policies{SHOW_TODO ? ' (TODO-confirm)' : ''}
            </h2>
            {property.houseRules && <p className="mt-2 text-sm text-[var(--color-ink)]">{property.houseRules}</p>}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--color-ink-muted)]">
              <li>
                Daily check-in {property.checkinTime ?? '12:00'} / check-out {property.checkoutTime ?? '11:00'}.
              </li>
              <li>Unpaid holds expire automatically after the booking hold window.</li>
              <li>Cancellation &amp; cleaning buffer follow property booking terms.</li>
            </ul>
          </section>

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
