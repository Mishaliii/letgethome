'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';
import { submitBookingReview } from '../../lib/account-api';

interface BookingReviewBoxProps {
  bookingId: string;
  existingReview?: { id: string; rating: number; comment: string | null } | null;
  accessToken: string;
  onSubmitted: (review: { id: string; rating: number; comment: string | null }) => void;
}

export function BookingReviewBox({
  bookingId,
  existingReview,
  accessToken,
  onSubmitted,
}: BookingReviewBoxProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (existingReview) {
    return (
      <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
        <h2 className="text-base font-bold text-[var(--color-ink)]">Your review</h2>
        <div className="mt-2 flex items-center gap-1 text-[var(--color-brand-orange)]">
          {Array.from({ length: existingReview.rating }).map((_, i) => (
            <Star key={i} className="h-4 w-4 fill-[var(--color-brand-orange)]" aria-hidden="true" />
          ))}
          <span className="ml-1 text-xs font-bold text-[var(--color-ink)]">{existingReview.rating}/5</span>
        </div>
        {existingReview.comment && (
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{existingReview.comment}</p>
        )}
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await submitBookingReview(
        { bookingId, rating, comment: comment.trim() || undefined },
        accessToken,
      );
      onSubmitted({ id: created.id, rating: created.rating, comment: created.comment });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5"
    >
      <h2 className="text-base font-bold text-[var(--color-ink)]">Write a review</h2>
      <p className="text-xs text-[var(--color-ink-muted)]">
        Share your stay experience to help fellow guests.
      </p>
      <div className="flex items-center gap-2">
        <label htmlFor="review-rating" className="text-xs font-semibold text-[var(--color-ink)]">
          Rating
        </label>
        <select
          id="review-rating"
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
          className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
        >
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'star' : 'stars'}
            </option>
          ))}
        </select>
      </div>
      <textarea
        rows={3}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="How was the room, cleanliness, and check-in?"
        aria-label="Review comment"
        className="w-full rounded-lg border border-[var(--color-input-border)] bg-white p-3 text-sm"
      />
      {error && <p className="text-xs font-medium text-red-600" role="alert">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {submitting ? 'Submitting...' : 'Submit review'}
      </button>
    </form>
  );
}
