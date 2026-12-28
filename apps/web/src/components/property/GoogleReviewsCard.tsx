'use client';

import type { GoogleReviewsResponse } from '@letgethome/types';
import { ExternalLink, Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fetchGoogleReviews } from '../../lib/api-client';

export function GoogleReviewsCard({ propertyId }: { propertyId: string }) {
  const [data, setData] = useState<GoogleReviewsResponse | null>(null);
  const [shouldFetch, setShouldFetch] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (shouldFetch) return;
    const node = sentinelRef.current;
    let observer: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setShouldFetch(true);
            observer?.disconnect();
          }
        },
        { rootMargin: '400px' },
      );
      observer.observe(node);
    }
    const timer = setTimeout(() => setShouldFetch(true), 250);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [shouldFetch]);

  useEffect(() => {
    if (!shouldFetch) return;
    let active = true;
    fetchGoogleReviews(propertyId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setData(null);
      });
    return () => {
      active = false;
    };
  }, [propertyId, shouldFetch]);

  if (!data || !data.enabled) {
    return <div ref={sentinelRef} aria-hidden="true" />;
  }

  const mapsHref =
    data.googleMapsUrl ??
    (data.placeId
      ? `https://www.google.com/maps/search/?api=1&query=Google&query_place_id=${encodeURIComponent(data.placeId)}`
      : null);

  return (
    <section
      aria-label="Google reviews"
      className="space-y-4 rounded-2xl border border-[var(--color-card-border)] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Google reviews</h2>
            <span className="rounded-full bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-ink-muted)]">
              {data.attribution || 'Powered by Google'}
            </span>
          </div>
          {data.hasLiveStats && data.rating !== null ? (
            <div className="mt-1.5 flex items-center gap-2 text-sm">
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-cream-page)] px-2 py-0.5 font-extrabold text-[var(--color-ink)]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                {data.rating.toFixed(1)}
              </span>
              <span className="text-xs text-[var(--color-ink-muted)]">
                {data.totalReviews.toLocaleString('en-IN')} reviews on Google (shown separately from Let Get Home score)
              </span>
            </div>
          ) : (
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              View verified public listings and guest reviews on Google Maps.
            </p>
          )}
        </div>

        {mapsHref && (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-3.5 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <span>See reviews on Google</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      {data.reviews.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.reviews.slice(0, 5).map((rev, idx) => (
            <article key={`${rev.authorName}-${idx}`} className="rounded-xl bg-[var(--color-cream-page)] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[var(--color-ink)]">{rev.authorName}</span>
                <span className="font-semibold text-[var(--color-ink)]">
                  ★ {rev.rating.toFixed(1)}
                </span>
              </div>
              {rev.relativeTimeDescription && (
                <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">{rev.relativeTimeDescription}</p>
              )}
              {rev.text && (
                <p className="mt-1.5 line-clamp-4 text-[var(--color-ink-muted)]">{rev.text}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
