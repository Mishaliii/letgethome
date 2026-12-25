'use client';

import { Lock, ScrollText } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { fetchPropertyNote, savePropertyNote, type PropertyDetailResponse } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

function formatPolicyText(text: string): string {
  if (SHOW_TODO) return text;
  return text.replace(/\s*\(TODO-confirm[^)]*\)/gi, '').trim();
}

interface PoliciesAndNoteSectionProps {
  property: PropertyDetailResponse;
}

export function PoliciesAndNoteSection({ property }: PoliciesAndNoteSectionProps) {
  const { accessToken, user } = useAuth();
  const [note, setNote] = useState('');
  const [noteStatus, setNoteStatus] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'error'>('idle');
  const [noteError, setNoteError] = useState('');
  const editedRef = useRef(false);

  useEffect(() => {
    editedRef.current = false;
    if (!accessToken) {
      setNote('');
      setNoteStatus('idle');
      return;
    }
    let active = true;
    setNoteStatus('loading');
    fetchPropertyNote(property.id, accessToken)
      .then((res) => {
        if (active && !editedRef.current) {
          setNote(res.note);
          setNoteStatus('idle');
        }
      })
      .catch(() => {
        if (active) setNoteStatus('idle');
      });
    return () => {
      active = false;
    };
  }, [accessToken, property.id]);

  async function handleSave(nextNote: string) {
    if (!accessToken) return;
    setNoteStatus('saving');
    setNoteError('');
    try {
      const res = await savePropertyNote(property.id, nextNote, accessToken);
      setNote(res.note);
      setNoteStatus('saved');
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Unable to save note.');
      setNoteStatus('error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-[var(--color-offer-fill)] p-4">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[var(--color-ink)]">
            Stay rules &amp; charges{SHOW_TODO ? ' (TODO-confirm)' : ''}
          </h3>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-white p-3">
            <p className="text-[var(--color-ink-muted)]">Check-in &amp; Check-out</p>
            <p className="mt-0.5 font-bold text-[var(--color-ink)]">
              {property.checkinTime ?? '12:00'} / {property.checkoutTime ?? '11:00'}
            </p>
          </div>
          <div className="rounded-xl bg-white p-3">
            <p className="text-[var(--color-ink-muted)]">Wi-Fi</p>
            <p className="mt-0.5 font-bold text-[var(--color-ink)]">
              {property.wifiFeePaise > 0 ? `₹${Math.round(property.wifiFeePaise / 100)} / stay` : 'Complimentary'}
            </p>
          </div>
          {property.breakfastPricePaise !== null && (
            <div className="rounded-xl bg-white p-3">
              <p className="text-[var(--color-ink-muted)]">Breakfast charge</p>
              <p className="mt-0.5 font-bold text-[var(--color-ink)]">
                ₹{Math.round(property.breakfastPricePaise / 100)} / guest
              </p>
            </div>
          )}
        </div>

        {property.houseRules && (
          <div className="mt-3 rounded-xl bg-white p-3.5 text-xs">
            <p className="font-bold text-[var(--color-ink)]">House rules</p>
            <p className="mt-1 text-[var(--color-ink-muted)]">{formatPolicyText(property.houseRules)}</p>
          </div>
        )}

        {property.announcements && (
          <div className="mt-3 rounded-xl bg-white p-3.5 text-xs">
            <p className="font-bold text-[var(--color-ink)]">Property announcements</p>
            <p className="mt-1 text-[var(--color-ink-muted)]">{formatPolicyText(property.announcements)}</p>
          </div>
        )}

        {property.policyNotes && (
          <div className="mt-3 rounded-xl bg-white p-3.5 text-xs">
            <p className="font-bold text-[var(--color-ink)]">Extras &amp; cancellation terms</p>
            <p className="mt-1 text-[var(--color-ink-muted)]">{formatPolicyText(property.policyNotes)}</p>
          </div>
        )}
      </div>

      <div id="your-note" className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-ink)]">
            <Lock className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>Your private note</span>
          </h2>
          <span className="text-[11px] text-[var(--color-ink-muted)]">Visible only to you</span>
        </div>

        {!user || !accessToken ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--color-cream-page)] p-4 text-xs">
            <p className="text-[var(--color-ink-muted)]">
              Sign in to save personal reminders for this stay (e.g. room preference or arrival notes).
            </p>
            <Link
              href={`/signin?redirect=${encodeURIComponent(`/stays/${property.id}`)}`}
              className="inline-flex min-h-[38px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 font-bold text-white"
            >
              Sign in to add note
            </Link>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            <label htmlFor="private-stay-note" className="sr-only">
              Private note for {property.name}
            </label>
            <textarea
              id="private-stay-note"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => {
                editedRef.current = true;
                setNote(e.target.value);
                if (noteStatus === 'saved') setNoteStatus('idle');
              }}
              placeholder="Write a private reminder for yourself (max 500 characters)..."
              className="w-full rounded-xl border border-[var(--color-input-border)] p-3 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[var(--color-ink-muted)]">
                {note.length} / 500 characters
                {noteStatus === 'saved' && ' · Saved'}
              </span>
              <div className="flex gap-2">
                {note.trim().length > 0 && (
                  <button
                    type="button"
                    disabled={noteStatus === 'saving'}
                    onClick={() => void handleSave('')}
                    className="min-h-[38px] rounded-lg border border-[var(--color-card-border)] px-3 text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Clear note
                  </button>
                )}
                <button
                  type="button"
                  disabled={noteStatus === 'saving'}
                  onClick={() => void handleSave(note)}
                  className="min-h-[38px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white disabled:opacity-50"
                >
                  {noteStatus === 'saving' ? 'Saving...' : 'Save note'}
                </button>
              </div>
            </div>
            {noteError && <p className="text-xs text-red-600">{noteError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
