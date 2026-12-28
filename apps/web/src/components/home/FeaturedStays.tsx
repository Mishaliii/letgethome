import type { PropertySummaryResponse } from '@letgethome/types';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { CompactStayCard } from '../shared/CompactStayCard';

interface FeaturedStaysProps {
  stays: Array<PropertySummaryResponse & { distanceKm?: number | null }>;
  loading: boolean;
  error: string;
  heading: string;
  viewMoreHref?: string;
  onRetry?: () => void;
}

export function FeaturedStays({
  stays,
  loading,
  error,
  heading,
  viewMoreHref = '/stays',
  onRetry,
}: FeaturedStaysProps) {
  const visibleStays = stays.slice(0, 3);

  return (
    <section id="featured" className="lgh-container py-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-[var(--color-ink)]">{heading}</h2>
        {!loading && !error && visibleStays.length > 0 && (
          <Link
            href={viewMoreHref}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--color-brand-orange)] px-3.5 text-xs font-bold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
          >
            <span>View more</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className={`h-72 animate-pulse rounded-[10px] bg-[var(--color-cream-page)] ${n === 3 ? 'hidden sm:block' : ''}`} />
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
      ) : visibleStays.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center text-sm text-[var(--color-ink-muted)]">
          No stays matched your filter. Try clearing the search or picking another city.
        </div>
      ) : (
        <div className="lgh-fade-in grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleStays.map((stay, idx) => (
            <div key={stay.id} className={idx === 2 ? 'hidden sm:block' : ''}>
              <CompactStayCard stay={stay} prefetchOnView={idx < 3} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
