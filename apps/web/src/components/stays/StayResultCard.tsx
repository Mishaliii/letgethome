import type { SearchStayItem } from '@letgethome/types';
import { MapPin, Star } from 'lucide-react';
import Link from 'next/link';
import { DemoImage } from '../shared/DemoImage';
import { SaveStayButton } from '../shared/SaveStayButton';

interface StayResultCardProps {
  stay: SearchStayItem;
  mode: 'HOURLY' | 'DAILY';
  queryString: string;
}

export function StayResultCard({ stay, mode, queryString }: StayResultCardProps) {
  const hasHourly = stay.minHourlyPaise !== null;
  const hasDaily = stay.minDailyPaise !== null;
  const badgeLabel = hasHourly && hasDaily ? 'Hourly + Daily' : hasHourly ? 'Hourly' : 'Daily';
  const showHourly = mode === 'HOURLY' ? hasHourly : !hasDaily && hasHourly;
  const pricePaise = showHourly ? (stay.minHourlyPaise ?? 0) : (stay.minDailyPaise ?? stay.minHourlyPaise ?? 0);
  const unitLabel = showHourly ? '/ 3 hrs' : '/ night';
  const detailHref = queryString ? `/stays/${stay.id}?${queryString}` : `/stays/${stay.id}`;

  return (
    <article className="flex flex-col overflow-hidden rounded-[10px] border border-[var(--color-card-border)] bg-white shadow-xs transition-shadow hover:shadow-md sm:flex-row">
      <div className="relative h-52 w-full shrink-0 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8] sm:h-auto sm:w-64">
        <DemoImage
          src={stay.coverPhotoUrl}
          alt={`${stay.name} in ${stay.areaName}, ${stay.cityName}`}
          className="h-full w-full object-cover"
        />
        <span className="absolute left-3 top-3 rounded-md bg-[var(--color-brand-orange)] px-2.5 py-1 text-xs font-bold text-white">
          {badgeLabel}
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
              <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
                {stay.type}
              </span>
              <h3 className="text-lg font-bold text-[var(--color-ink)]">{stay.name}</h3>
            </div>
            {stay.reviewSummary && stay.reviewSummary.count > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-cream-chip)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink)]">
                <Star className="h-3.5 w-3.5 fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]" aria-hidden="true" />
                {stay.reviewSummary.averageRating} ({stay.reviewSummary.count})
              </span>
            )}
          </div>

          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[var(--color-ink-muted)]">
            <MapPin className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>{stay.areaName}, {stay.cityName}</span>
            {stay.distanceKm !== null && (
              <span className="ml-2 font-semibold text-[var(--color-brand-orange)]">
                {stay.distanceKm} km away
              </span>
            )}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-divider)] pt-4">
          <div>
            <span className="text-xs text-[var(--color-ink-muted)]">Starting from</span>
            <p className="text-xl font-extrabold text-[var(--color-ink)]">
              ₹{Math.round(pricePaise / 100)}{' '}
              <span className="text-xs font-normal text-[var(--color-ink-muted)]">{unitLabel}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SaveStayButton propertyId={stay.id} />
            <Link
              href={detailHref}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white hover:opacity-95"
            >
              Book now
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
