'use client';

import type { PropertyDetailBundleResponse, PropertyReviewsResponse, PropertySummaryResponse } from '@letgethome/types';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchPropertyBundle,
  type PropertyDetailResponse,
} from '../../lib/api-client';
import { consumeStayNavTiming } from '../../lib/use-stay-prefetch';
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

export function PropertyDetailClient({
  propertyId,
  initialBundle,
}: {
  propertyId: string;
  initialBundle?: PropertyDetailBundleResponse | null;
}) {
  const sp = useSearchParams();
  const [property, setProperty] = useState<PropertyDetailResponse | null>(initialBundle?.property ?? null);
  const [reviews, setReviews] = useState<PropertyReviewsResponse | null>(initialBundle?.reviews ?? null);
  const [similar, setSimilar] = useState<PropertySummaryResponse[]>(initialBundle?.similar ?? []);
  const [loading, setLoading] = useState(!initialBundle);
  const [error, setError] = useState('');

  const initFirstRoom = initialBundle?.property.rooms[0];
  const initType = sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY';
  const initPlan =
    initFirstRoom?.ratePlans.find((rp) => rp.type === initType) ?? initFirstRoom?.ratePlans[0];

  const [selectedRoomId, setSelectedRoomId] = useState(initFirstRoom?.id ?? '');
  const [selectedRatePlanId, setSelectedRatePlanId] = useState(initPlan?.id ?? '');
  const [selectedMode, setSelectedMode] = useState<'HOURLY' | 'DAILY'>(initPlan?.type ?? initType);
  const [selectedHours, setSelectedHours] = useState<number>(
    initPlan?.slotHours ?? (Number(sp.get('hours') ?? 3) || 3),
  );
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set(['facilities', 'about']));

  const loadProperty = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const bundle = await fetchPropertyBundle(propertyId);
      setProperty(bundle.property);
      setReviews(bundle.reviews);
      setSimilar(bundle.similar);
      const firstRoom = bundle.property.rooms[0];
      if (firstRoom) {
        const initMode = sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY';
        const firstPlan =
          firstRoom.ratePlans.find((rp) => rp.type === initMode) ?? firstRoom.ratePlans[0];
        setSelectedRoomId(firstRoom.id);
        setSelectedRatePlanId(firstPlan?.id ?? '');
        if (firstPlan) {
          setSelectedMode(firstPlan.type);
          setSelectedHours(firstPlan.slotHours ?? 3);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load property details.');
    } finally {
      setLoading(false);
    }
  }, [propertyId, sp]);

  useEffect(() => {
    if (initialBundle && initialBundle.property.id === property?.id) {
      return;
    }
    void loadProperty();
  }, [initialBundle, loadProperty, property?.id]);

  useEffect(() => {
    if (!loading && property) {
      const ms = consumeStayNavTiming();
      if (ms !== null && typeof window !== 'undefined') {
        (window as unknown as { __lghLastClickToContentMs?: number }).__lghLastClickToContentMs = ms;
      }
    }
  }, [loading, property]);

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
    return (
      <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6">
        <div className="h-5 w-48 animate-pulse rounded bg-[var(--color-cream-page)]" />
        <div className="h-[340px] w-full animate-pulse rounded-2xl bg-[var(--color-cream-page)]" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="h-12 w-3/4 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
            <div className="h-44 animate-pulse rounded-2xl bg-[var(--color-cream-page)]" />
          </div>
          <div className="h-[460px] animate-pulse rounded-2xl bg-[var(--color-cream-page)]" />
        </div>
      </div>
    );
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
    <div className="lgh-fade-in mx-auto max-w-[1200px] space-y-8 px-4 py-6 sm:px-6">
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
