'use client';

import type { CancelBookingResponse, CancelPreviewResponse, PaymentConfigResponse } from '@letgethome/types';
import Link from 'next/link';
import { use, useCallback, useEffect, useState } from 'react';
import { fetchPaymentConfig } from '../../../lib/api-client';
import { AccountShell } from '../../../components/account/AccountShell';
import { BookingInvoiceButton } from '../../../components/account/BookingInvoiceButton';
import { BookingReviewBox } from '../../../components/account/BookingReviewBox';
import {
  cancelBooking,
  fetchBookingDetail,
  fetchCancelPreview,
  type GuestBookingItem,
} from '../../../lib/account-api';
import { useAuth } from '../../../lib/auth-store';

function formatInr(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { accessToken, user } = useAuth();
  const [booking, setBooking] = useState<GuestBookingItem | null>(null);
  const [preview, setPreview] = useState<CancelPreviewResponse | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse | null>(null);
  const [refundTo, setRefundTo] = useState<'ORIGINAL' | 'WALLET'>('ORIGINAL');
  const [cancelResult, setCancelResult] = useState<CancelBookingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');

  const loadDetail = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchBookingDetail(id, accessToken);
      setBooking(data);
      if (data.status === 'HELD' || data.status === 'CONFIRMED') {
        const prev = await fetchCancelPreview(id, accessToken);
        setPreview(prev);
      } else {
        setPreview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load booking details.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, id]);

  useEffect(() => {
    void loadDetail();
    fetchPaymentConfig().then(setPaymentConfig).catch(() => {});
  }, [loadDetail]);

  async function handleCancel() {
    if (!accessToken || !booking) return;
    setCancelling(true);
    setError('');
    try {
      const res = await cancelBooking(booking.id, `web-cancel-${crypto.randomUUID()}`, refundTo, accessToken);
      setCancelResult(res);
      setBooking((prev) => (prev ? { ...prev, status: 'CANCELLED' } : prev));
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setCancelling(false);
    }
  }

  return (
    <AccountShell title="Booking details" subtitle="Review stay window, invoice, cancellation refund preview, and reviews.">
      <div className="space-y-6">
        <Link href="/bookings" className="inline-block text-sm font-semibold text-[var(--color-brand-orange)]">
          ← Back to My bookings
        </Link>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadDetail()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            Loading booking...
          </div>
        ) : booking ? (
          <div className="space-y-5">
            {paymentConfig?.demoPaymentsEnabled && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900" role="status">
                Test payment, no real money
              </div>
            )}
            <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-[var(--color-brand-orange)]">
                    {booking.referenceCode} · {booking.bookingType}
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold text-[var(--color-ink)]">{booking.room.property.name}</h2>
                  <p className="text-sm text-[var(--color-ink-muted)]">
                    {booking.room.name} ({booking.room.roomType})
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)]">{booking.room.property.addressLine}</p>
                </div>
                <span className="rounded-full bg-[var(--color-cream-chip)] px-3.5 py-1 text-xs font-bold text-[var(--color-ink)]">
                  {booking.status}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-[var(--color-cream-page)] p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-[var(--color-ink-muted)]">Check-in</p>
                  <p className="font-semibold">{new Date(booking.startAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-ink-muted)]">Check-out</p>
                  <p className="font-semibold">{new Date(booking.endAt).toLocaleString()}</p>
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-[var(--color-divider)] pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--color-ink-muted)]">Room tariff</span>
                  <span>{formatInr(booking.baseAmountPaise)}</span>
                </div>
                {booking.discountPaise > 0 && (
                  <div className="flex justify-between text-green-700">
                    <span>Coupon discount</span>
                    <span>-{formatInr(booking.discountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[var(--color-ink-muted)]">GST</span>
                  <span>{formatInr(booking.gstPaise)}</span>
                </div>
                {booking.walletUsedPaise > 0 && (
                  <div className="flex justify-between text-green-700">
                    <span>Wallet credit applied</span>
                    <span>-{formatInr(booking.walletUsedPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[var(--color-divider)] pt-2 text-base font-extrabold">
                  <span>Total paid / payable</span>
                  <span>{formatInr(booking.totalAmountPaise)}</span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <BookingInvoiceButton booking={booking} guestEmail={user?.email} />
                <Link
                  href={`/stays/${booking.room.property.id}`}
                  className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--color-input-border)] px-4 text-sm font-semibold text-[var(--color-ink)]"
                >
                  View property
                </Link>
              </div>
            </div>

            {cancelResult && (
              <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-900">
                Booking cancelled. Estimated refund: <strong>{formatInr(cancelResult.refundPaise)}</strong> ({cancelResult.refundTo === 'WALLET' ? 'credited to wallet' : 'to original payment method'}).
              </div>
            )}

            {preview && (booking.status === 'HELD' || booking.status === 'CONFIRMED') && (
              <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 space-y-4">
                <h3 className="text-lg font-bold text-[var(--color-ink)]">Cancel booking &amp; refund preview</h3>
                <p className="text-sm text-[var(--color-ink-muted)]">
                  {booking.status === 'HELD'
                    ? 'This booking hold has not been charged yet. Cancelling releases the room immediately.'
                    : preview.freeCancellation
                      ? `Eligible for full refund (${Math.round(preview.freeBeforeMinutes / 60)}h+ before check-in).`
                      : `Inside the late cancellation window (${Math.round(preview.lateRefundBps / 100)}% refund applies).`}
                </p>
                <p className="text-base font-extrabold text-[var(--color-ink)]">
                  Estimated refund: <span className="text-[var(--color-brand-orange)]">{formatInr(preview.refundPaise)}</span>
                </p>

                {booking.status === 'CONFIRMED' && (
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="inline-flex min-h-[40px] items-center gap-2">
                      <input
                        type="radio"
                        name="refundTo"
                        checked={refundTo === 'ORIGINAL'}
                        onChange={() => setRefundTo('ORIGINAL')}
                      />
                      <span>Original payment method</span>
                    </label>
                    <label className="inline-flex min-h-[40px] items-center gap-2">
                      <input
                        type="radio"
                        name="refundTo"
                        checked={refundTo === 'WALLET'}
                        onChange={() => setRefundTo('WALLET')}
                      />
                      <span>Instant Let Get Home Wallet credit</span>
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => void handleCancel()}
                  className="min-h-[44px] rounded-lg bg-[var(--color-dark-panel)] px-5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm cancellation'}
                </button>
              </div>
            )}

            {booking.status === 'COMPLETED' && accessToken && (
              <BookingReviewBox
                bookingId={booking.id}
                existingReview={booking.review}
                accessToken={accessToken}
                onSubmitted={(rev) => setBooking((prev) => (prev ? { ...prev, review: rev } : prev))}
              />
            )}
          </div>
        ) : null}
      </div>
    </AccountShell>
  );
}
