import type { PropertySummaryResponse } from '@letgethome/types';
import { CompactStayCard } from '../shared/CompactStayCard';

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
          {stays.map((stay) => (
            <CompactStayCard key={stay.id} stay={stay} />
          ))}
        </div>
      )}
    </section>
  );
}
