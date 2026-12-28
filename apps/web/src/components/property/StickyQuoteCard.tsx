'use client';

import type { QuoteResponse } from '@letgethome/types';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchBookingQuote, type PropertyDetailResponse } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';
import { QuoteBreakdownBox } from './QuoteBreakdownBox';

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
  const [extrasOpen, setExtrasOpen] = useState(false);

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
    <aside
      data-testid="sticky-quote-card"
      className="sticky top-24 max-h-[calc(100vh-6.5rem)] overflow-y-auto rounded-2xl border border-[var(--color-card-border)] bg-white p-4 shadow-md"
    >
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
            className={`min-h-[36px] flex-1 rounded-full text-xs font-bold ${
              mode === t ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
            }`}
          >
            {t === 'HOURLY' ? 'Hourly' : 'Daily'}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2.5">
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-[var(--color-ink-muted)]">Room</span>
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
            className="min-h-[38px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
          >
            {property.rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.roomType}, up to {r.maxGuests})
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--color-ink-muted)]">
              {mode === 'HOURLY' ? 'Date' : 'Check-in'}
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[38px] w-full rounded-lg border border-[var(--color-input-border)] px-2 text-xs"
            />
          </label>

          {mode === 'HOURLY' ? (
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-[var(--color-ink-muted)]">Start time</span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-[var(--color-input-border)] px-2 text-xs"
              />
            </label>
          ) : (
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-[var(--color-ink-muted)]">Check-out</span>
              <input
                type="date"
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-[var(--color-input-border)] px-2 text-xs"
              />
            </label>
          )}
        </div>

        {mode === 'HOURLY' && (
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-[var(--color-ink-muted)]">Duration</span>
            <select
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="min-h-[38px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
            >
              <option value={3}>3 hours</option>
              <option value={6}>6 hours</option>
              <option value={12}>12 hours</option>
            </select>
          </label>
        )}

        <div>
          <button
            type="button"
            aria-expanded={extrasOpen}
            onClick={() => setExtrasOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-brand-orange)] hover:underline"
          >
            <span>Have a coupon?</span>
            {extrasOpen ? <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>

          {extrasOpen && (
            <div className="mt-2 space-y-2 rounded-lg border border-[var(--color-divider)] bg-[var(--color-cream-page)] p-2.5">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Coupon code (e.g. SAMPLE3HR)"
                aria-label="Coupon code"
                className="min-h-[36px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  checked={useWallet}
                  onChange={(e) => setUseWallet(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-brand-orange)]"
                />
                <span>Apply wallet balance</span>
              </label>
            </div>
          )}
        </div>
      </div>

      <QuoteBreakdownBox
        quote={quote}
        quoteLoading={quoteLoading}
        quoteError={quoteError}
        initialTariffPaise={matchingPlan?.pricePaise ?? null}
      />

      <button
        type="button"
        disabled={!selectedRoom || !matchingPlan}
        onClick={handleProceed}
        className="mt-3 min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white hover:opacity-95 disabled:opacity-45"
      >
        Reserve &amp; Checkout
      </button>
    </aside>
  );
}
