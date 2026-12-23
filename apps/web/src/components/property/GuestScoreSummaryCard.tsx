'use client';

import type { PropertyReviewsResponse, ReviewSummary } from '@letgethome/types';
import { MessageSquareQuote } from 'lucide-react';

interface GuestScoreSummaryCardProps {
  reviewSummary?: ReviewSummary;
  reviews: PropertyReviewsResponse | null;
}

const SUB_LABELS: Array<{ key: 'cleanliness' | 'location' | 'value' | 'facilities' | 'service'; label: string }> = [
  { key: 'cleanliness', label: 'Cleanliness' },
  { key: 'location', label: 'Location' },
  { key: 'value', label: 'Value' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'service', label: 'Service' },
];

export function GuestScoreSummaryCard({ reviewSummary, reviews }: GuestScoreSummaryCardProps) {
  if (!reviewSummary || reviewSummary.count === 0) return null;

  const subScores = reviewSummary.subScores;
  const quotes = (reviews?.items ?? [])
    .filter((r) => Boolean(r.comment && r.comment.trim().length > 0))
    .slice(0, 4);

  return (
    <section className="rounded-2xl border border-[var(--color-card-border)] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-brand-orange)] text-lg font-extrabold text-white">
            {reviewSummary.averageRating.toFixed(1)}
          </div>
          <div>
            <p className="text-base font-bold text-[var(--color-ink)]">
              {reviewSummary.label ?? 'Guest score'}
            </p>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Based on {reviewSummary.count} {reviewSummary.count === 1 ? 'review' : 'reviews'} (out of 5)
            </p>
          </div>
        </div>
        <a href="#reviews" className="text-xs font-bold text-[var(--color-brand-orange)] hover:underline">
          Read all reviews
        </a>
      </div>

      {subScores && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SUB_LABELS.map(({ key, label }) => {
            const val = subScores[key];
            if (typeof val !== 'number') return null;
            return (
              <div key={key} className="rounded-lg bg-[var(--color-cream-page)] p-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-ink)]">
                  <span>{label}</span>
                  <span>{val.toFixed(1)}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[var(--color-brand-orange)]"
                    style={{ width: `${Math.min(100, Math.round((val / 5) * 100))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {quotes.length > 0 && (
        <div className="mt-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Guests who stayed here liked
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {quotes.map((q) => {
              const firstName = q.guestName.trim().split(/\s+/)[0] || 'Guest';
              const text = (q.comment ?? '').trim();
              const snippet = text.length > 105 ? `${text.slice(0, 102).trim()}...` : text;
              return (
                <div key={q.id} className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-3 text-xs">
                  <p className="flex items-start gap-1.5 text-[var(--color-ink)]">
                    <MessageSquareQuote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
                    <span>&ldquo;{snippet}&rdquo;</span>
                  </p>
                  <p className="mt-1 font-semibold text-[var(--color-ink-muted)]">— {firstName}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
