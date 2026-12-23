'use client';

import type { OwnerReviewItem } from '@letgethome/types';
import { Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import { fetchOwnerReviews, replyOwnerReview } from '../../../lib/owner-api';

export default function OwnerReviewsPage() {
  const { accessToken, user } = useAuth();
  const [reviews, setReviews] = useState<OwnerReviewItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadReviews = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    setError('');
    try {
      setReviews(await fetchOwnerReviews(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reviews.');
    }
  }, [accessToken, user?.ownerStatus]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  async function handleReply(e: React.FormEvent, reviewId: string) {
    e.preventDefault();
    const text = (drafts[reviewId] ?? '').trim();
    if (!accessToken || !text) return;
    setBusyId(reviewId);
    setError('');
    try {
      await replyOwnerReview(reviewId, text, accessToken);
      await loadReviews();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save reply.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <OwnerShell title="Guest reviews" subtitle="Read verified guest feedback and publish owner replies.">
      <div className="space-y-4">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}

        {reviews.length === 0 ? (
          <p className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            No guest reviews on your properties yet.
          </p>
        ) : (
          reviews.map((rev) => (
            <article key={rev.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--color-ink)]">{rev.propertyName}</h2>
                  <p className="text-xs text-[var(--color-ink-muted)]">By {rev.guestName} · {new Date(rev.createdAt).toLocaleDateString()}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-cream-chip)] px-3 py-1 text-xs font-bold">
                  <Star className="h-3.5 w-3.5 fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]" aria-hidden="true" />
                  {rev.rating}/5
                </span>
              </div>
              {rev.comment && <p className="text-sm text-[var(--color-ink)]">{rev.comment}</p>}

              {rev.ownerReply ? (
                <div className="rounded-lg bg-[var(--color-cream-page)] p-3 text-xs">
                  <p className="font-bold text-[var(--color-brand-orange)]">Your reply</p>
                  <p className="mt-1 text-[var(--color-ink)]">{rev.ownerReply}</p>
                </div>
              ) : (
                <form onSubmit={(e) => void handleReply(e, rev.id)} className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={drafts[rev.id] ?? ''}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                    placeholder="Write an owner reply..."
                    aria-label={`Reply to ${rev.guestName}`}
                    className="min-h-[40px] flex-1 rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busyId === rev.id}
                    className="min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {busyId === rev.id ? 'Posting...' : 'Reply'}
                  </button>
                </form>
              )}
            </article>
          ))
        )}
      </div>
    </OwnerShell>
  );
}
