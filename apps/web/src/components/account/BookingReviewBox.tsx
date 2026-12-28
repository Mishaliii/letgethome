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

type GuestTypeOption = 'solo' | 'couple' | 'family' | 'group' | 'business';

const SUB_CATEGORIES = [
  { key: 'cleanliness', label: 'Cleanliness' },
  { key: 'location', label: 'Location' },
  { key: 'value', label: 'Value' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'service', label: 'Service' },
] as const;

type SubCategoryKey = (typeof SUB_CATEGORIES)[number]['key'];

function StarRow({
  label,
  value,
  onChange,
  namePrefix,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  namePrefix: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-[var(--color-ink)]">{label}</span>
      <div className="flex items-center gap-1" role="group" aria-label={`${label} rating`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${namePrefix} ${n} ${n === 1 ? 'star' : 'stars'}`}
            aria-pressed={value >= n}
            className="rounded p-1 transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-orange)]"
          >
            <Star
              className={`h-4 w-4 ${
                value >= n
                  ? 'fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]'
                  : 'text-neutral-300'
              }`}
              aria-hidden="true"
            />
          </button>
        ))}
        <span className="ml-1 w-6 text-right text-xs font-bold text-[var(--color-ink)]">{value}/5</span>
      </div>
    </div>
  );
}

export function BookingReviewBox({
  bookingId,
  existingReview,
  accessToken,
  onSubmitted,
}: BookingReviewBoxProps) {
  const [rating, setRating] = useState(5);
  const [guestType, setGuestType] = useState<GuestTypeOption>('couple');
  const [subs, setSubs] = useState<Record<SubCategoryKey, number>>({
    cleanliness: 5,
    location: 5,
    value: 5,
    facilities: 5,
    service: 5,
  });
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (existingReview) {
    return (
      <div id="review" className="scroll-mt-24 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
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
        {
          bookingId,
          rating,
          guestType,
          cleanliness: subs.cleanliness,
          location: subs.location,
          value: subs.value,
          facilities: subs.facilities,
          service: subs.service,
          comment: comment.trim() || undefined,
        },
        accessToken,
      );
      await fetch('/revalidate-stay', { method: 'POST' }).catch(() => {});
      onSubmitted({ id: created.id, rating: created.rating, comment: created.comment });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      id="review"
      onSubmit={handleSubmit}
      className="scroll-mt-24 space-y-4 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5"
    >
      <div>
        <h2 className="text-base font-bold text-[var(--color-ink)]">Rate your stay</h2>
        <p className="text-xs text-[var(--color-ink-muted)]">
          Share your stay experience to help fellow guests. Plain text only (up to 500 characters).
        </p>
      </div>

      <div className="space-y-2 rounded-lg border border-[var(--color-card-border)] bg-white p-3.5">
        <StarRow label="Overall rating" value={rating} onChange={setRating} namePrefix="Overall" />
        <div className="border-t border-[var(--color-divider)] pt-2 space-y-1.5">
          {SUB_CATEGORIES.map((sub) => (
            <StarRow
              key={sub.key}
              label={sub.label}
              value={subs[sub.key]}
              onChange={(val) => setSubs((prev) => ({ ...prev, [sub.key]: val }))}
              namePrefix={sub.label}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="review-guest-type" className="text-xs font-semibold text-[var(--color-ink)]">
          Trip type
        </label>
        <select
          id="review-guest-type"
          value={guestType}
          onChange={(e) => setGuestType(e.target.value as GuestTypeOption)}
          className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-medium"
        >
          <option value="couple">Couple</option>
          <option value="family">Family</option>
          <option value="solo">Solo</option>
          <option value="business">Business</option>
          <option value="group">Group</option>
        </select>
      </div>

      <div>
        <textarea
          rows={3}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value.slice(0, 500))}
          placeholder="How was the room, cleanliness, location, and service?"
          aria-label="Review comment"
          className="w-full rounded-lg border border-[var(--color-input-border)] bg-white p-3 text-sm"
        />
        <p className="mt-1 text-right text-[11px] text-[var(--color-ink-muted)]">{comment.length} / 500</p>
      </div>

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
