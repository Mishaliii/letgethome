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
import { DetailAccordion } from './DetailAccordion';
import { DetailHeaderBar } from './DetailHeaderBar';
import { DetailStickyTabs } from './DetailStickyTabs';
import { FaqAndMoreSection } from './FaqAndMoreSection';
import { GoogleReviewsCard } from './GoogleReviewsCard';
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

const ACCORDION_IDS = new Set(['facilities', 'about', 'faq', 'things-to-do', 'location', 'policies']);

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
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set(['facilities', 'about']));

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

  function toggleAccordion(id: string) {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleOpenSection(id: string) {
    if (!ACCORDION_IDS.has(id)) return;
    setOpenSections((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  if (loading) {
    return <div className="mx-auto max-w-[1200px] px-4 py-12 text-sm text-[var(--color-ink-muted)] sm:px-6">Loading stay details...</div>;
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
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
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-6 sm:px-6">
      <DetailHeaderBar property={property} />
      <PhotoGallery photos={property.photos} propertyName={property.name} />
      <DetailStickyTabs onSelectTab={handleOpenSection} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <GuestScoreSummaryCard reviewSummary={property.reviewSummary} reviews={reviews} />
          <HighlightsHostCard
            property={property}
            onJumpToLocation={() => {
              handleOpenSection('location');
              requestAnimationFrame(() => document.getElementById('location')?.scrollIntoView({ behavior: 'smooth' }));
            }}
          />

          <RoomSelectorSection
            property={property}
            selectedRoomId={selectedRoomId}
            selectedRatePlanId={selectedRatePlanId}
            onSelectRatePlan={handleSelectRatePlan}
          />

          <DetailAccordion
            id="facilities"
            title="Popular facilities & amenities"
            subtitle={`${property.amenities.length} available at this property`}
            open={openSections.has('facilities')}
            onToggle={() => toggleAccordion('facilities')}
          >
            <SpacesAndFacilitiesSection property={property} mode="facilities" />
          </DetailAccordion>

          <DetailAccordion
            id="about"
            title="About this stay & property specs"
            subtitle={`${property.bedrooms} bedrooms · ${property.bathrooms} baths · ${property.areaSqft} sq ft`}
            open={openSections.has('about')}
            onToggle={() => toggleAccordion('about')}
            tone="cream"
          >
            <SpacesAndFacilitiesSection property={property} mode="about" />
          </DetailAccordion>

          <DetailAccordion
            id="faq"
            title="Frequently asked questions"
            open={openSections.has('faq')}
            onToggle={() => toggleAccordion('faq')}
          >
            <FaqAndMoreSection property={property} />
          </DetailAccordion>

          <DetailAccordion
            id="things-to-do"
            title="Things to do & journey options"
            open={openSections.has('things-to-do')}
            onToggle={() => toggleAccordion('things-to-do')}
          >
            <ThingsToDoSection property={property} />
          </DetailAccordion>

          <DetailAccordion
            id="location"
            title="Location & nearby places"
            subtitle={`${property.addressLine} — ${property.area.name}, ${property.city.name}`}
            open={openSections.has('location')}
            onToggle={() => toggleAccordion('location')}
            tone="cream"
          >
            <LocationSection property={property} />
          </DetailAccordion>

          <DetailAccordion
            id="policies"
            title="Property policies & your note"
            open={openSections.has('policies')}
            onToggle={() => toggleAccordion('policies')}
          >
            <PoliciesAndNoteSection property={property} />
          </DetailAccordion>

          <ReviewsExplorerSection property={property} initialReviews={reviews} />

          <GoogleReviewsCard propertyId={property.id} />

          {similar.length > 0 && (
            <section>
              <h2 className="text-xl font-bold text-[var(--color-ink)]">Similar stays nearby</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
