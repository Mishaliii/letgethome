'use client';

import type { SearchStayItem } from '@letgethome/types';
import { Bath, BedDouble, MapPin, Maximize2, PhoneCall, Star, Users } from 'lucide-react';
import Link from 'next/link';
import { useStayPrefetch } from '../../lib/use-stay-prefetch';
import { DemoImage } from '../shared/DemoImage';
import { SaveStayButton } from '../shared/SaveStayButton';
import { useSupport } from '../support/SupportContext';

interface StayResultCardProps {
  stay: SearchStayItem;
  mode: 'HOURLY' | 'DAILY';
  queryString: string;
  prefetchOnView?: boolean;
}

export function StayResultCard({ stay, mode, queryString, prefetchOnView = false }: StayResultCardProps) {
  const { openCallbackModal } = useSupport();
  const hasHourly = stay.minHourlyPaise !== null;
  const hasDaily = stay.minDailyPaise !== null;
  const badgeLabel = hasHourly && hasDaily ? 'Hourly + Daily' : hasHourly ? 'Hourly' : 'Daily';
  const showHourly = mode === 'HOURLY' ? hasHourly : !hasDaily && hasHourly;
  const pricePaise = showHourly ? (stay.minHourlyPaise ?? 0) : (stay.minDailyPaise ?? stay.minHourlyPaise ?? 0);
  const unitLabel = showHourly ? '/ 3 hrs' : '/ night';
  const detailHref = queryString ? `/stays/${stay.id}?${queryString}` : `/stays/${stay.id}`;
  const { cardRef, triggerPrefetch, recordClick } = useStayPrefetch(detailHref, prefetchOnView);
  const visibleAmenities = (stay.topAmenities ?? []).slice(0, 4);
  const extraAmenities = Math.max(0, (stay.amenitiesCount ?? visibleAmenities.length) - visibleAmenities.length);

  return (
    <article
      ref={cardRef}
      onMouseEnter={triggerPrefetch}
      className="lgh-interactive flex flex-col overflow-hidden rounded-[10px] border border-[var(--color-card-border)] bg-white shadow-xs hover:shadow-md sm:flex-row"
    >
      <div className="relative h-52 w-full shrink-0 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8] sm:h-auto sm:w-64">
        <DemoImage
          src={stay.coverPhotoUrl}
          alt={`${stay.name} in ${stay.areaName}, ${stay.cityName}`}
          className="h-full w-full object-cover"
        />
        <span className="absolute left-3 top-3 rounded-md bg-[var(--color-brand-orange)] px-2.5 py-1 text-xs font-bold text-white">
          {stay.type} · {badgeLabel}
        </span>
        {stay.verified && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[var(--color-ink)] shadow-xs">
            <img src="/brand/badge.png" alt="Verified property" className="h-4 w-4 object-contain" />
            Verified
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-[var(--color-ink)]">{stay.name}</h3>
                {stay.starClass !== null && stay.starClass > 0 && (
                  <span className="text-xs font-bold text-amber-600" aria-label={`${stay.starClass} star property`}>
                    {'★'.repeat(stay.starClass)}
                  </span>
                )}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--color-ink-muted)]">
                <MapPin className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
                <span>{stay.areaName}, {stay.cityName}</span>
                {stay.distanceKm !== null && (
                  <span className="ml-2 font-semibold text-[var(--color-brand-orange)]">
                    {stay.distanceKm} km away
                  </span>
                )}
              </p>
            </div>

            {stay.reviewSummary && stay.reviewSummary.count > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-cream-chip)] px-3 py-1 text-xs font-bold text-[var(--color-ink)]">
                <Star className="h-3.5 w-3.5 fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]" aria-hidden="true" />
                <span>
                  {stay.reviewSummary.averageRating}
                  {stay.reviewSummary.label ? ` ${stay.reviewSummary.label}` : ''}, {stay.reviewSummary.count} reviews
                </span>
              </span>
            )}
          </div>

          {stay.shortDescription && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--color-ink-muted)]">
              {stay.shortDescription}
            </p>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs font-medium text-[var(--color-ink)] sm:grid-cols-4">
            <span className="inline-flex items-center gap-1.5">
              <BedDouble className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              {stay.bedrooms ?? 1} Bedrooms
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Bath className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              {stay.bathrooms ?? 1} Baths
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Maximize2 className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              {stay.areaSqft ?? 450} sqft
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              {stay.maxGuests ?? 2} Guests
            </span>
          </div>

          {visibleAmenities.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {visibleAmenities.map((am) => (
                <span
                  key={am.code}
                  className="rounded-full border border-[var(--color-card-border)] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-ink)]"
                >
                  {am.label}
                </span>
              ))}
              {extraAmenities > 0 && (
                <span className="rounded-full bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-brand-orange)]">
                  +{extraAmenities} more
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-divider)] pt-4">
          <div>
            <span className="text-xs text-[var(--color-ink-muted)]">Starting from</span>
            <p className="text-xl font-extrabold text-[var(--color-ink)]">
              ₹{Math.round(pricePaise / 100)}{' '}
              <span className="text-xs font-normal text-[var(--color-ink-muted)]">{unitLabel}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SaveStayButton propertyId={stay.id} />
            <button
              type="button"
              onClick={() =>
                openCallbackModal({
                  source: 'HOME_FORM',
                  topic: `Callback enquiry for ${stay.name}`,
                  city: stay.cityName,
                })
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
            >
              <PhoneCall className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
              <span>Request callback</span>
            </button>
            <Link
              href={detailHref}
              prefetch={false}
              onMouseEnter={triggerPrefetch}
              onFocus={triggerPrefetch}
              onClick={() => {
                recordClick();
                try {
                  if (typeof window !== 'undefined') {
                    sessionStorage.setItem(
                      'lgh_stays_scroll',
                      JSON.stringify({ url: `${window.location.pathname}${window.location.search}`, y: window.scrollY }),
                    );
                  }
                } catch {
                  // Ignore storage errors
                }
              }}
              className="lgh-interactive inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white hover:opacity-95"
            >
              Book now
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
