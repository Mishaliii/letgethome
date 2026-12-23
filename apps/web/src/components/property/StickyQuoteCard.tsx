'use client';

import type { QuoteResponse } from '@letgethome/types';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchBookingQuote, type PropertyDetailResponse } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

interface StickyQuoteCardProps {
  property: PropertyDetailResponse;
  selectedRoomId?: string;
  selectedMode?: 'HOURLY' | 'DAILY';
  selectedHours?: number;
  selectedRatePlanId?: string;
  onSelectionChange?: (roomId: string, ratePlanId: string, mode: 'HOURLY' | 'DAILY', hours: number) => void;
}

function defaultTomorrowDate(): string {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
}

function defaultTwoDaysDate(): string {
  return new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
}

export function StickyQuoteCard({
  property,
  selectedRoomId,
  selectedMode,
  selectedHours,
  selectedRatePlanId,
  onSelectionChange,
}: StickyQuoteCardProps) {
  const router = useRouter();
  const sp = useSearchParams();
  const { accessToken } = useAuth();

  const initialMode = selectedMode ?? (sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY');
  const [mode, setMode] = useState<'HOURLY' | 'DAILY'>(initialMode);
  const [roomId, setRoomId] = useState<string>(selectedRoomId ?? property.rooms[0]?.id ?? '');
  const [date, setDate] = useState<string>(sp.get('date') || sp.get('checkIn') || defaultTomorrowDate());
  const [startTime, setStartTime] = useState<string>(sp.get('startTime') || '14:00');
  const [checkOutDate, setCheckOutDate] = useState<string>(sp.get('checkOut') || defaultTwoDaysDate());
  const [hours, setHours] = useState<number>(selectedHours ?? (Number(sp.get('hours') ?? 3) || 3));
  const [couponCode, setCouponCode] = useState('');
  const [useWallet, setUseWallet] = useState(false);

  useEffect(() => {
    if (selectedRoomId) setRoomId(selectedRoomId);
    if (selectedMode) setMode(selectedMode);
    if (selectedHours) setHours(selectedHours);
  }, [selectedRoomId, selectedMode, selectedHours]);

  const selectedRoom = property.rooms.find((r) => r.id === roomId) ?? property.rooms[0];
  const matchingPlan =
    (selectedRatePlanId && selectedRoom?.ratePlans.find((rp) => rp.id === selectedRatePlanId)) ||
    selectedRoom?.ratePlans.find((rp) => rp.type === mode && (mode === 'DAILY' || rp.slotHours === hours)) ||
    selectedRoom?.ratePlans.find((rp) => rp.type === mode) ||
    selectedRoom?.ratePlans[0];

  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [quoteLoading, setQuoteLoading] = useState(false);

  useEffect(() => {
    if (!selectedRoom || !matchingPlan) return;
    let active = true;
    setQuoteLoading(true);
    setQuoteError('');

    const payload =
      matchingPlan.type === 'HOURLY'
        ? {
            roomId: selectedRoom.id,
            ratePlanId: matchingPlan.id,
            type: 'HOURLY' as const,
            startAt: new Date(`${date}T${startTime || '14:00'}:00+05:30`).toISOString(),
            hours: matchingPlan.slotHours ?? hours,
            ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
            useWallet,
          }
        : {
            roomId: selectedRoom.id,
            ratePlanId: matchingPlan.id,
            type: 'DAILY' as const,
            checkInDate: date,
            checkOutDate: checkOutDate > date ? checkOutDate : defaultTwoDaysDate(),
            ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
            useWallet,
          };

    fetchBookingQuote(payload, accessToken)
      .then((res) => {
        if (active) setQuote(res);
      })
      .catch((err) => {
        if (active) {
          setQuote(null);
          setQuoteError(err instanceof Error ? err.message : 'Unable to calculate quote');
        }
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, checkOutDate, couponCode, date, hours, matchingPlan, selectedRoom, startTime, useWallet]);

  function handleProceed() {
    if (!selectedRoom || !matchingPlan) return;
    const qs = new URLSearchParams({
      propertyId: property.id,
      roomId: selectedRoom.id,
      ratePlanId: matchingPlan.id,
      type: matchingPlan.type,
      date,
      startTime,
      hours: String(matchingPlan.slotHours ?? hours),
      checkIn: date,
      checkOut: checkOutDate > date ? checkOutDate : defaultTwoDaysDate(),
      ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
      ...(useWallet ? { useWallet: 'true' } : {}),
    });
    router.push(`/checkout?${qs.toString()}`);
  }

  return (
    <aside className="sticky top-24 rounded-2xl border border-[var(--color-card-border)] bg-white p-5 shadow-md">
      <div className="inline-flex w-full rounded-full bg-[var(--color-cream-page)] p-1">
        {(['HOURLY', 'DAILY'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setMode(t);
              const nextPlan = selectedRoom?.ratePlans.find((rp) => rp.type === t) ?? matchingPlan;
              if (onSelectionChange && selectedRoom && nextPlan) {
                onSelectionChange(selectedRoom.id, nextPlan.id, t, nextPlan.slotHours ?? hours);
              }
            }}
            className={`min-h-[40px] flex-1 rounded-full text-xs font-bold ${
              mode === t ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
            }`}
          >
            {t === 'HOURLY' ? 'Hourly' : 'Daily'}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Room</span>
          <select
            value={selectedRoom?.id ?? ''}
            onChange={(e) => {
              const nextRoomId = e.target.value;
              setRoomId(nextRoomId);
              const nextRoom = property.rooms.find((r) => r.id === nextRoomId);
              const nextPlan = nextRoom?.ratePlans.find((rp) => rp.type === mode) ?? nextRoom?.ratePlans[0];
              if (onSelectionChange && nextPlan) {
                onSelectionChange(nextRoomId, nextPlan.id, nextPlan.type, nextPlan.slotHours ?? hours);
              }
            }}
            className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          >
            {property.rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.roomType}, up to {r.maxGuests} guests)
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
              {mode === 'HOURLY' ? 'Date' : 'Check-in'}
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] px-2.5 text-sm"
            />
          </label>

          {mode === 'HOURLY' ? (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Start time</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] px-2.5 text-sm"
              />
            </label>
          ) : (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Check-out</span>
              <input
                type="date"
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] px-2.5 text-sm"
              />
            </label>
          )}
        </div>

        {mode === 'HOURLY' && (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Duration</span>
            <select
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value={3}>3 hours</option>
              <option value={6}>6 hours</option>
              <option value={12}>12 hours</option>
            </select>
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Coupon code</span>
          <input
            type="text"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="e.g. SAMPLE3HR"
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>

        <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-ink)]">
          <input
            type="checkbox"
            checked={useWallet}
            onChange={(e) => setUseWallet(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-brand-orange)]"
          />
          <span>Apply wallet balance (when signed in)</span>
        </label>
      </div>

      <div className="mt-4 rounded-xl bg-[var(--color-cream-page)] p-4 text-sm">
        {quoteLoading ? (
          <p className="text-xs text-[var(--color-ink-muted)]">Calculating server quote...</p>
        ) : quoteError ? (
          <p className="text-xs text-red-600">{quoteError}</p>
        ) : quote ? (
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[var(--color-ink-muted)]">Base fare</span>
              <span>₹{(quote.baseAmountPaise / 100).toFixed(2)}</span>
            </div>
            {quote.discountPaise > 0 && (
              <div className="flex justify-between text-green-700">
                <span>Coupon discount</span>
                <span>-₹{(quote.discountPaise / 100).toFixed(2)}</span>
              </div>
            )}
            {quote.walletUsedPaise > 0 && (
              <div className="flex justify-between text-green-700">
                <span>Wallet credit</span>
                <span>-₹{(quote.walletUsedPaise / 100).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--color-ink-muted)]">
                GST ({quote.gstRateBps / 100}%{process.env.NEXT_PUBLIC_SHOW_TODO === 'true' ? ' TODO-confirm' : ''})
              </span>
              <span>₹{(quote.gstPaise / 100).toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--color-divider)] pt-2 text-base font-extrabold text-[var(--color-ink)]">
              <span>Total</span>
              <span>₹{(quote.totalAmountPaise / 100).toFixed(2)}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--color-ink-muted)]">Select a room and slot to see live pricing.</p>
        )}
      </div>

      <button
        type="button"
        disabled={!selectedRoom || !matchingPlan}
        onClick={handleProceed}
        className="mt-4 min-h-[46px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white hover:opacity-95 disabled:opacity-45"
      >
        Reserve &amp; Checkout
      </button>
    </aside>
  );
}
