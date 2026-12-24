'use client';

import type { AdminReviewItem } from '@letgethome/types';
import { useState } from 'react';
import { setAdminReviewVisibility } from '../../lib/admin-ops-api';

interface AdminReviewsModerationCardProps {
  reviews: AdminReviewItem[];
  accessToken: string;
  onAction: (label: string, fn: () => Promise<unknown>) => Promise<void>;
}

export function AdminReviewsModerationCard({
  reviews,
  accessToken,
  onAction,
}: AdminReviewsModerationCardProps) {
  const [reasons, setReasons] = useState<Record<string, string>>({});

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
      <h2 className="text-base font-bold">Guest reviews moderation ({reviews.length})</h2>
      {reviews.length === 0 ? (
        <p className="text-xs text-[var(--color-ink-muted)]">No guest reviews submitted yet.</p>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div key={rev.id} className="space-y-2 rounded-lg bg-[var(--color-cream-page)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[var(--color-ink)]">
                    {rev.propertyName} ({rev.propertyRef})
                  </span>
                  <span className="ml-2 text-[var(--color-ink-muted)]">
                    · {rev.guestName} · ★ {rev.rating}/5
                  </span>
                  {rev.isHidden && (
                    <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                      Hidden
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!rev.isHidden ? (
                    <>
                      <input
                        type="text"
                        placeholder="Hide reason (required)"
                        aria-label={`Hide reason for review ${rev.id}`}
                        value={reasons[rev.id] ?? ''}
                        onChange={(e) => setReasons((p) => ({ ...p, [rev.id]: e.target.value }))}
                        className="min-h-[34px] rounded border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void onAction('Review hidden.', () =>
                            setAdminReviewVisibility(
                              rev.id,
                              true,
                              (reasons[rev.id] || 'Policy violation').trim(),
                              accessToken,
                            ),
                          )
                        }
                        className="min-h-[34px] rounded border border-red-300 bg-white px-3 font-semibold text-red-700"
                      >
                        Hide
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void onAction('Review restored.', () =>
                          setAdminReviewVisibility(rev.id, false, 'Restored by admin', accessToken),
                        )
                      }
                      className="min-h-[34px] rounded border border-emerald-300 bg-white px-3 font-semibold text-emerald-700"
                    >
                      Unhide
                    </button>
                  )}
                </div>
              </div>
              {rev.comment && <p className="text-[var(--color-ink-muted)]">{rev.comment}</p>}
              {rev.isHidden && rev.hiddenReason && (
                <p className="text-[11px] font-semibold text-red-700">Reason: {rev.hiddenReason}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
