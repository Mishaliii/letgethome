'use client';

import type { BookingResponse, PaymentConfigResponse, QuoteResponse } from '@letgethome/types';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  completeMockPayment,
  createBookingHold,
  createPaymentOrder,
  fetchBookingQuote,
  fetchPaymentConfig,
  fetchPropertyDetail,
  fetchWallet,
  type PropertyDetailResponse,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';
import { CheckoutAuthBox } from './CheckoutAuthBox';
import { CheckoutConfirmationCard } from './CheckoutConfirmationCard';

export function CheckoutClient() {
  const sp = useSearchParams();
  const { accessToken } = useAuth();

  const propertyId = sp.get('propertyId') ?? '';
  const roomId = sp.get('roomId') ?? '';
  const ratePlanId = sp.get('ratePlanId') ?? '';
  const type = (sp.get('type') === 'DAILY' ? 'DAILY' : 'HOURLY') as 'HOURLY' | 'DAILY';
  const date = sp.get('date') ?? new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const startTime = sp.get('startTime') ?? '14:00';
  const hours = Number(sp.get('hours') ?? 3) || 3;
  const checkIn = sp.get('checkIn') ?? date;
  const checkOut = sp.get('checkOut') ?? new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);

  const [property, setProperty] = useState<PropertyDetailResponse | null>(null);
  const [couponCode, setCouponCode] = useState(sp.get('couponCode') ?? '');
  const [useWallet, setUseWallet] = useState(sp.get('useWallet') === 'true');
  const [walletBalancePaise, setWalletBalancePaise] = useState<number | null>(null);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<BookingResponse | null>(null);

  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  const quotePayload = useMemo(
    () =>
      type === 'HOURLY'
        ? {
            roomId,
            ratePlanId,
            type: 'HOURLY' as const,
            startAt: new Date(`${date}T${startTime}:00+05:30`).toISOString(),
            hours,
            ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
            useWallet,
          }
        : {
            roomId,
            ratePlanId,
            type: 'DAILY' as const,
            checkInDate: checkIn,
            checkOutDate: checkOut,
            ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
            useWallet,
          },
    [checkIn, checkOut, couponCode, date, hours, ratePlanId, roomId, startTime, type, useWallet],
  );

  useEffect(() => {
    fetchPaymentConfig().then(setPaymentConfig).catch(() => {});
  }, []);

  useEffect(() => {
    if (!propertyId) return;
    fetchPropertyDetail(propertyId).then(setProperty).catch(() => {});
  }, [propertyId]);

  useEffect(() => {
    if (!roomId || !ratePlanId) return;
    fetchBookingQuote(quotePayload, accessToken).then(setQuote).catch((e) => setError(e instanceof Error ? e.message : 'Quote failed'));
  }, [accessToken, quotePayload, ratePlanId, roomId]);

  useEffect(() => {
    if (!accessToken) return;
    fetchWallet(accessToken)
      .then((w) => setWalletBalancePaise(w.balancePaise))
      .catch(() => {});
  }, [accessToken]);

  async function handleConfirmAndPay() {
    if (!accessToken) {
      setError('Please sign in first.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const booking = await createBookingHold(quotePayload, idempotencyKey, accessToken);
      const order = await createPaymentOrder(booking.id, accessToken);
      await completeMockPayment(order.providerOrderId);
      setConfirmedBooking({ ...booking, status: 'CONFIRMED' as BookingResponse['status'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking payment failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (!propertyId || !roomId || !ratePlanId) {
    return (
      <div className="lgh-container py-14 text-center">
        <p className="text-sm text-[var(--color-ink-muted)]">No stay selected for checkout.</p>
        <Link href="/stays" className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white">
          Browse stays
        </Link>
      </div>
    );
  }

  if (confirmedBooking) {
    return (
      <CheckoutConfirmationCard
        booking={confirmedBooking}
        propertyName={property?.name}
        demoPaymentsEnabled={Boolean(paymentConfig?.demoPaymentsEnabled)}
        accessToken={accessToken}
      />
    );
  }

  return (
    <div className="lgh-container py-10">
      <div className="mb-3">
        <Link
          href={`/stays/${encodeURIComponent(propertyId)}`}
          className="text-xs font-bold text-[var(--color-brand-orange)] hover:underline"
        >
          ← Back to stay
        </Link>
      </div>
      <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Checkout</h1>
      {paymentConfig?.demoPaymentsEnabled && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900" role="status">
          Test payment, no real money — bookings confirmed on this demo use simulated payments.
        </div>
      )}
      {paymentConfig && !paymentConfig.demoPaymentsEnabled && paymentConfig.provider === 'MOCK' && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700" role="alert">
          Demo mock payment is currently turned off on this server. Set DEMO_PAYMENTS=true for demo checkout or configure Razorpay.
        </div>
      )}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <CheckoutAuthBox onError={setError} />

          <section className="rounded-xl border border-[var(--color-card-border)] bg-white p-6">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">2. Discounts &amp; Wallet</h2>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Coupon code</span>
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="SAMPLE3HR"
                  className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
                />
              </label>

              <label className="flex items-center gap-2.5 pt-5 text-sm font-medium text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  checked={useWallet}
                  onChange={(e) => setUseWallet(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-brand-orange)]"
                />
                <span>
                  Use wallet{walletBalancePaise !== null ? ` (₹${(walletBalancePaise / 100).toFixed(2)} available)` : ''}
                </span>
              </label>
            </div>
          </section>
        </div>

        <aside className="rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Price summary</h2>
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">{property?.name ?? 'Selected Stay'}</p>

          {quote && (
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Base fare</span>
                <span>₹{(quote.baseAmountPaise / 100).toFixed(2)}</span>
              </div>
              {quote.discountPaise > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Coupon</span>
                  <span>-₹{(quote.discountPaise / 100).toFixed(2)}</span>
                </div>
              )}
              {quote.walletUsedPaise > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Wallet</span>
                  <span>-₹{(quote.walletUsedPaise / 100).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>
                  GST ({quote.gstRateBps / 100}%{process.env.NEXT_PUBLIC_SHOW_TODO === 'true' ? ' TODO-confirm' : ''})
                </span>
                <span>₹{(quote.gstPaise / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-[var(--color-divider)] pt-3 text-base font-extrabold">
                <span>Total payable</span>
                <span>₹{(quote.totalAmountPaise / 100).toFixed(2)}</span>
              </div>
            </div>
          )}

          {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

          <button
            type="button"
            disabled={
              submitting ||
              !accessToken ||
              !quote ||
              Boolean(paymentConfig && !paymentConfig.demoPaymentsEnabled && paymentConfig.provider === 'MOCK')
            }
            onClick={handleConfirmAndPay}
            className="mt-5 min-h-[46px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white hover:opacity-95 disabled:opacity-45"
          >
            {submitting ? 'Processing mock payment...' : 'Confirm & Pay (Mock)'}
          </button>
        </aside>
      </div>
    </div>
  );
}
