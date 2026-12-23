import type { BookingStatus, CancelPreviewResponse, RatePlanType } from '@letgethome/types';

/** Computes refund eligibility and amount using admin_settings cancellation rules. */
export function computeCancellationRefund(params: {
  booking: {
    id: string;
    bookingType: string;
    status: string;
    startAt: Date;
    totalAmountPaise: number;
  };
  settings: {
    hourlyFreeBeforeMinutes: number;
    dailyFreeBeforeMinutes: number;
    lateRefundBps: number;
  };
  nowMs?: number;
}): CancelPreviewResponse {
  const { booking, settings, nowMs = Date.now() } = params;
  const freeBeforeMinutes =
    booking.bookingType === 'HOURLY'
      ? settings.hourlyFreeBeforeMinutes
      : settings.dailyFreeBeforeMinutes;
  const freeCancellation = (booking.startAt.getTime() - nowMs) / 60_000 >= freeBeforeMinutes;
  const wasConfirmed = booking.status === 'CONFIRMED';

  const refundPaise = !wasConfirmed
    ? 0
    : freeCancellation
      ? booking.totalAmountPaise
      : Math.round((booking.totalAmountPaise * settings.lateRefundBps) / 10_000);

  return {
    bookingId: booking.id,
    status: booking.status as BookingStatus,
    bookingType: booking.bookingType as RatePlanType,
    freeBeforeMinutes,
    freeCancellation,
    refundPaise,
    lateRefundBps: settings.lateRefundBps,
    totalAmountPaise: booking.totalAmountPaise,
  };
}
