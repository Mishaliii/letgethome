'use client';

import type { BookingResponse, QuoteResponse } from '@letgethome/types';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  captureGuestId,
  completeMockPayment,
  createBookingHold,
  createPaymentOrder,
  fetchBookingQuote,
  fetchPropertyDetail,
  fetchWallet,
  requestOtp,
  verifyOtp,
  type PropertyDetailResponse,
} from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

export function CheckoutClient() {
  const sp = useSearchParams();
  const { accessToken, user, setSession } = useAuth();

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

  const [email, setEmail] = useState('');
  const [guestName, setGuestName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [authStatus, setAuthStatus] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<BookingResponse | null>(null);

  const [idType, setIdType] = useState('Aadhaar');
  const [idNumber, setIdNumber] = useState('');
  const [idSaved, setIdSaved] = useState(false);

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

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await requestOtp(email);
      setOtpSent(true);
      setAuthStatus(
        res.demoCode
          ? `Demo mode: your code is ${res.demoCode}`
          : `OTP sent (expires in ${res.expiresInMinutes} mins).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request OTP');
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const auth = await verifyOtp(email, otpCode, guestName || undefined);
      setSession(auth);
      setAuthStatus(`Signed in as ${auth.user.email}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    }
  }

  async function handleConfirmAndPay() {
    if (!accessToken) {
      setError('Please sign in with Email OTP first.');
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

  async function handleSaveGuestId(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !confirmedBooking) return;
    setError('');
    try {
      await captureGuestId(confirmedBooking.id, { guestIdType: idType, guestIdNumber: idNumber }, accessToken);
      setIdSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save guest ID');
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
      <div className="lgh-container py-12">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8">
          <div className="flex items-center gap-2 text-green-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Booking Confirmed</h1>
          </div>
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            Reference: <strong className="text-[var(--color-ink)]">{confirmedBooking.referenceCode}</strong> · Status:{' '}
            <strong>{confirmedBooking.status}</strong>
          </p>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            {property?.name} · Paid ₹{(confirmedBooking.totalAmountPaise / 100).toFixed(2)}
          </p>

          <form onSubmit={handleSaveGuestId} className="mt-6 space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <h2 className="text-sm font-bold text-[var(--color-ink)]">Guest ID details (after booking)</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                aria-label="ID type"
                className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              >
                <option value="Aadhaar">Aadhaar</option>
                <option value="Passport">Passport</option>
                <option value="Driving Licence">Driving Licence</option>
              </select>
              <input
                type="text"
                required
                minLength={4}
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                placeholder="ID number"
                aria-label="ID number"
                className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={idSaved}
              className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {idSaved ? 'Guest ID saved' : 'Save ID details'}
            </button>
          </form>

          {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
          <Link href="/" className="mt-6 inline-block text-sm font-semibold text-[var(--color-brand-orange)] hover:underline">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="lgh-container py-10">
      <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Checkout</h1>
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">1. Guest sign-in (Email OTP)</h2>
            {user ? (
              <p className="mt-2 text-sm text-green-700">
                Signed in as <strong>{user.name}</strong> ({user.email})
              </p>
            ) : (
              <div className="mt-3 space-y-4">
                <form onSubmit={handleRequestOtp} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Full name"
                    aria-label="Full name"
                    className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Guest email"
                    aria-label="Guest email"
                    className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
                  />
                  <button type="submit" className="min-h-[42px] rounded-lg bg-[var(--color-dark-panel)] px-4 text-sm font-semibold text-white">
                    {otpSent ? 'Resend OTP' : 'Send OTP'}
                  </button>
                </form>

                {otpSent && (
                  <form onSubmit={handleVerifyOtp} className="flex flex-wrap gap-3">
                    <input
                      type="text"
                      required
                      minLength={6}
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      aria-label="6-digit OTP"
                      className="min-h-[42px] w-44 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
                    />
                    <button type="submit" className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white">
                      Verify OTP
                    </button>
                  </form>
                )}
                {authStatus && <p className="text-xs text-[var(--color-ink-muted)]">{authStatus}</p>}
              </div>
            )}
          </section>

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
            disabled={submitting || !accessToken || !quote}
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
