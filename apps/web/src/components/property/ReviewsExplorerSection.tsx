'use client';

import type { PropertyReviewsResponse, ReviewSubScores } from '@letgethome/types';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { fetchPropertyReviews, type PropertyDetailResponse } from '../../lib/api-client';

interface ReviewsExplorerSectionProps {
  property: PropertyDetailResponse;
  initialReviews: PropertyReviewsResponse | null;
}

const SUB_LABELS: Array<{ key: keyof ReviewSubScores; label: string }> = [
  { key: 'cleanliness', label: 'Cleanliness' },
  { key: 'location', label: 'Location' },
  { key: 'value', label: 'Value' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'service', label: 'Service' },
];

function scoreLabel(rating: number): string {
  if (rating >= 4.5) return 'Exceptional';
  if (rating >= 4.0) return 'Very good';
  if (rating >= 3.5) return 'Good';
  if (rating >= 3.0) return 'Pleasant';
  return 'Rated';
}

function buildRuleBasedHighlights(subScores?: ReviewSubScores): string | null {
  if (!subScores) return null;
  const strong = SUB_LABELS.filter(({ key }) => {
    const val = subScores[key];
    return typeof val === 'number' && val >= 4.0;
  }).sort((a, b) => (subScores[b.key] ?? 0) - (subScores[a.key] ?? 0));

  if (strong.length === 0) return null;
  const topNames = strong.slice(0, 3).map((s) => `${s.label.toLowerCase()} (${(subScores[s.key] ?? 0).toFixed(1)}/5)`);
  if (topNames.length === 1) return `Guests rated ${topNames[0]} especially highly.`;
  return `Guests consistently praised ${topNames.slice(0, -1).join(', ')} and ${topNames[topNames.length - 1]}.`;
}

export function ReviewsExplorerSection({ property, initialReviews }: ReviewsExplorerSectionProps) {
  const [data, setData] = useState<PropertyReviewsResponse | null>(initialReviews);
  const [guestType, setGuestType] = useState('');
  const [roomType, setRoomType] = useState('');
  const [topic, setTopic] = useState('');
  const [sort, setSort] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const limit = 4;
  const hasFilters = Boolean(guestType || roomType || topic.trim() || sort !== 'newest' || page > 1);
  const roomTypes = Array.from(new Set(property.rooms.map((r) => r.roomType)));

  const loadFiltered = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      try {
        const res = await fetchPropertyReviews(property.id, {
          guestType: guestType || undefined,
          roomType: roomType || undefined,
          topic: topic.trim() || undefined,
          sort,
          page: nextPage,
          limit,
        });
        setData(res);
      } finally {
        setLoading(false);
      }
    },
    [guestType, property.id, roomType, sort, topic],
  );

  useEffect(() => {
    if (!hasFilters && initialReviews) {
      setData(initialReviews);
      return;
    }
    void loadFiltered(page);
  }, [hasFilters, initialReviews, loadFiltered, page]);

  const summary = data?.reviewSummary ?? property.reviewSummary;
  if (!summary || summary.count === 0) {
    return (
      <section id="reviews" className="scroll-mt-36 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
        <h2 className="text-lg font-bold text-[var(--color-ink)]">Guest reviews</h2>
        <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">No reviews yet</p>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          Verified guests can share a star rating and review from My Bookings once their stay is completed.
        </p>
        <Link
          href="/bookings"
          className="mt-3 inline-flex min-h-[38px] items-center rounded-lg border border-[var(--color-card-border)] bg-white px-3.5 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
        >
          Go to My Bookings
        </Link>
      </section>
    );
  }

  const total = data?.total ?? data?.items.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const likedText = buildRuleBasedHighlights(summary.subScores);

  return (
    <section id="reviews" className="scroll-mt-36 space-y-5 rounded-2xl border border-[var(--color-card-border)] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-brand-orange)] text-lg font-extrabold text-white">
            {summary.averageRating.toFixed(1)}
          </span>
          <div>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              Guest reviews · {summary.label ?? scoreLabel(summary.averageRating)}
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)]">{summary.count} verified reviews</p>
          </div>
        </div>
      </div>

      {summary.subScores && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SUB_LABELS.map(({ key, label }) => {
            const val = summary.subScores?.[key];
            if (typeof val !== 'number') return null;
            return (
              <div key={key} className="rounded-xl bg-[var(--color-cream-page)] p-3 text-xs">
                <div className="flex justify-between font-bold text-[var(--color-ink)]">
                  <span>{label}</span>
                  <span>{val.toFixed(1)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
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

      {likedText && (
        <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-3.5 text-xs">
          <p className="font-bold text-[var(--color-ink)]">What guests liked</p>
          <p className="mt-1 text-[var(--color-ink-muted)]">{likedText}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <select
          aria-label="Filter reviews by guest type"
          value={guestType}
          onChange={(e) => {
            setGuestType(e.target.value);
            setPage(1);
          }}
          className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
        >
          <option value="">All travellers</option>
          <option value="solo">Solo</option>
          <option value="couple">Couple</option>
          <option value="family">Family</option>
          <option value="group">Group</option>
          <option value="business">Business</option>
        </select>

        <select
          aria-label="Filter reviews by room type"
          value={roomType}
          onChange={(e) => {
            setRoomType(e.target.value);
            setPage(1);
          }}
          className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
        >
          <option value="">All room types</option>
          {roomTypes.map((rt) => (
            <option key={rt} value={rt}>{rt}</option>
          ))}
        </select>

        <input
          type="text"
          aria-label="Filter reviews by topic"
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value);
            setPage(1);
          }}
          placeholder="Topic (e.g. clean, wifi, breakfast)"
          className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] px-3 text-xs"
        />

        <select
          aria-label="Sort reviews"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as 'newest' | 'highest' | 'lowest');
            setPage(1);
          }}
          className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
        >
          <option value="newest">Newest first</option>
          <option value="highest">Highest score</option>
          <option value="lowest">Lowest score</option>
        </select>
      </div>

      {loading ? (
        <p className="text-xs text-[var(--color-ink-muted)]">Loading filtered reviews...</p>
      ) : !data || data.items.length === 0 ? (
        <p className="rounded-xl bg-[var(--color-cream-page)] p-4 text-xs text-[var(--color-ink-muted)]">
          No reviews match the selected filters.
        </p>
      ) : (
        <div className="space-y-3">
          {data.items.slice(0, limit).map((rev) => {
            const firstName = rev.guestFirstName || rev.guestName.trim().split(/\s+/)[0] || 'Guest';
            return (
              <article key={rev.id} className="rounded-xl border border-[var(--color-card-border)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md bg-[var(--color-brand-orange)] px-2 py-0.5 font-bold text-white">
                      {rev.rating.toFixed(1)} · {scoreLabel(rev.rating)}
                    </span>
                    <span className="font-bold text-[var(--color-ink)]">{firstName}</span>
                    {rev.guestType && <span className="capitalize text-[var(--color-ink-muted)]">· {rev.guestType}</span>}
                    {rev.roomType && <span className="text-[var(--color-ink-muted)]">· {rev.roomType}</span>}
                    {rev.lengthOfStay && <span className="text-[var(--color-ink-muted)]">· {rev.lengthOfStay}</span>}
                  </div>
                  <span className="text-[11px] text-[var(--color-ink-muted)]">
                    {new Date(rev.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                {rev.title && <h3 className="mt-2 text-sm font-bold text-[var(--color-ink)]">{rev.title}</h3>}
                {rev.comment && <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{rev.comment}</p>}
                {rev.ownerReply && (
                  <p className="mt-2 rounded-lg bg-[var(--color-cream-page)] p-2.5 text-xs text-[var(--color-ink)]">
                    Owner reply: {rev.ownerReply}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <nav aria-label="Reviews pagination" className="flex flex-wrap items-center gap-1.5 pt-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => setPage(pNum)}
              aria-current={pNum === page ? 'page' : undefined}
              className={`min-h-[36px] min-w-[36px] rounded-lg border px-3 text-xs font-bold ${
                pNum === page
                  ? 'border-[var(--color-brand-orange)] bg-[var(--color-brand-orange)] text-white'
                  : 'border-[var(--color-card-border)] bg-white text-[var(--color-ink)]'
              }`}
            >
              {pNum}
            </button>
          ))}
          {page < totalPages && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[36px] rounded-lg border border-[var(--color-card-border)] bg-white px-3 text-xs font-bold text-[var(--color-ink)]"
            >
              Next
            </button>
          )}
        </nav>
      )}
    </section>
  );
}
