import { MapPin, Star } from 'lucide-react';
import Link from 'next/link';
import type { PropertySummaryResponse } from '@letgethome/types';
import { DemoImage } from '../shared/DemoImage';

interface FeaturedStaysProps {
  stays: Array<PropertySummaryResponse & { distanceKm?: number | null }>;
  loading: boolean;
  error: string;
  heading: string;
  onRetry?: () => void;
}

export function FeaturedStays({ stays, loading, error, heading, onRetry }: FeaturedStaysProps) {
  return (
    <section id="featured" className="lgh-container py-8">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-[var(--color-ink)]">{heading}</h2>
        {!loading && !error && stays.length > 0 && (
          <span className="text-sm font-semibold text-[var(--color-brand-orange)]">
            {stays.length} stays
          </span>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-[10px] bg-[var(--color-cream-page)]" />
          ))}
        </div>
      ) : error ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          role="alert"
        >
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[40px] rounded-lg bg-red-700 px-4 text-xs font-semibold text-white hover:bg-red-800"
            >
              Retry
            </button>
          )}
        </div>
      ) : stays.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center text-sm text-[var(--color-ink-muted)]">
          No stays matched your filter. Try clearing the search or picking another city.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {stays.map((stay) => {
            const hasHourly = stay.minHourlyPaise !== null;
            const hasDaily = stay.minDailyPaise !== null;
            const badgeLabel =
              hasHourly && hasDaily ? 'Hourly + Daily' : hasHourly ? 'Hourly' : 'Daily';
            const priceText = hasHourly
              ? `₹${Math.round((stay.minHourlyPaise ?? 0) / 100)} / 3 hrs`
              : `₹${Math.round((stay.minDailyPaise ?? 0) / 100)} / night`;

            return (
              <article
                key={stay.id}
                className="overflow-hidden rounded-[10px] border border-[var(--color-card-border)] bg-white shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="relative h-48 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8]">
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

                <div className="p-4">
                  <h3 className="text-base font-bold text-[var(--color-ink)]">{stay.name}</h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-ink-muted)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                    <span>{stay.areaName}, {stay.cityName}</span>
                    {stay.distanceKm !== undefined && stay.distanceKm !== null && (
                      <span className="ml-auto font-semibold text-[var(--color-brand-orange)]">
                        {stay.distanceKm} km
                      </span>
                    )}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--color-divider)] pt-3">
                    <div>
                      <p className="text-sm font-bold text-[var(--color-ink)]">
                        <span className="mr-1 text-xs font-normal text-[var(--color-ink-muted)]">From</span>
                        {priceText}
                      </p>
                      {stay.reviewSummary && stay.reviewSummary.count > 0 && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--color-ink-muted)]">
                          <Star className="h-3 w-3 fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]" aria-hidden="true" />
                          <span>{stay.reviewSummary.averageRating} ({stay.reviewSummary.count})</span>
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/stays/${stay.id}`}
                      className="inline-flex min-h-[36px] items-center text-sm font-semibold text-[var(--color-brand-orange)] hover:underline"
                    >
                      View stay
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
