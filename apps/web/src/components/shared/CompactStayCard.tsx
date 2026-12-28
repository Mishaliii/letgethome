'use client';

import type { PropertySummaryResponse } from '@letgethome/types';
import { Bath, BedDouble, MapPin, Maximize2, Star, Users } from 'lucide-react';
import Link from 'next/link';
import { useStayPrefetch } from '../../lib/use-stay-prefetch';
import { DemoImage } from './DemoImage';

interface CompactStayCardProps {
  stay: PropertySummaryResponse & { distanceKm?: number | null };
  href?: string;
  prefetchOnView?: boolean;
}

export function CompactStayCard({ stay, href, prefetchOnView = false }: CompactStayCardProps) {
  const detailHref = href ?? `/stays/${stay.id}`;
  const { cardRef, triggerPrefetch, recordClick } = useStayPrefetch(detailHref, prefetchOnView);
  const hasHourly = stay.minHourlyPaise !== null;
  const hasDaily = stay.minDailyPaise !== null;
  const badgeLabel = hasHourly && hasDaily ? 'Hourly + Daily' : hasHourly ? 'Hourly' : 'Daily';
  const priceText = hasHourly
    ? `₹${Math.round((stay.minHourlyPaise ?? 0) / 100)} / 3 hrs`
    : `₹${Math.round((stay.minDailyPaise ?? 0) / 100)} / night`;

  return (
    <article
      ref={cardRef}
      onMouseEnter={triggerPrefetch}
      className="lgh-interactive overflow-hidden rounded-[10px] border border-[var(--color-card-border)] bg-white shadow-xs hover:shadow-md"
    >
      <div className="relative h-48 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8]">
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

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-bold text-[var(--color-ink)]">{stay.name}</h3>
          {stay.starClass !== null && stay.starClass > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-amber-600" aria-label={`${stay.starClass} star property`}>
              {stay.starClass}★
            </span>
          )}
        </div>

        <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-ink-muted)]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <span>{stay.areaName}, {stay.cityName}</span>
          {stay.distanceKm !== undefined && stay.distanceKm !== null && (
            <span className="ml-auto font-semibold text-[var(--color-brand-orange)]">
              {stay.distanceKm} km
            </span>
          )}
        </p>

        <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-lg bg-[var(--color-cream-page)] px-2.5 py-2 text-[11px] font-medium text-[var(--color-ink)]">
          <span className="inline-flex items-center gap-1" title="Bedrooms">
            <BedDouble className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
            {stay.bedrooms ?? 1}
          </span>
          <span className="inline-flex items-center gap-1" title="Bathrooms">
            <Bath className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
            {stay.bathrooms ?? 1}
          </span>
          <span className="inline-flex items-center gap-1" title="Area sq ft">
            <Maximize2 className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
            {stay.areaSqft ?? 450}
          </span>
          <span className="inline-flex items-center gap-1" title="Max guests">
            <Users className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
            {stay.maxGuests ?? 2}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--color-divider)] pt-3">
          <div>
            <p className="text-sm font-bold text-[var(--color-ink)]">
              <span className="mr-1 text-xs font-normal text-[var(--color-ink-muted)]">From</span>
              {priceText}
            </p>
            {stay.reviewSummary && stay.reviewSummary.count > 0 && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--color-ink-muted)]">
                <Star className="h-3 w-3 fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]" aria-hidden="true" />
                <span>
                  {stay.reviewSummary.averageRating}
                  {stay.reviewSummary.label ? ` ${stay.reviewSummary.label}` : ''} ({stay.reviewSummary.count})
                </span>
              </p>
            )}
          </div>
          <Link
            href={detailHref}
            prefetch={false}
            onMouseEnter={triggerPrefetch}
            onFocus={triggerPrefetch}
            onClick={recordClick}
            className="lgh-interactive inline-flex min-h-[36px] items-center text-sm font-semibold text-[var(--color-brand-orange)] hover:underline"
          >
            View stay
          </Link>
        </div>
      </div>
    </article>
  );
}
