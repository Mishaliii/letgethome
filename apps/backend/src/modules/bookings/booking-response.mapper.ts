import type { BookingResponse, BookingStatus, RatePlanType } from '@letgethome/types';

export function mapBookingResponse(b: {
  id: string;
  referenceCode: string;
  status: string;
  roomId: string;
  bookingType: string;
  startAt: Date | string;
  endAt: Date | string;
  bufferEndAt: Date | string;
  baseAmountPaise: number;
  discountPaise: number;
  walletUsedPaise: number;
  gstPaise: number;
  totalAmountPaise: number;
  holdExpiresAt: Date | string | null;
}): BookingResponse {
  return {
    id: b.id,
    referenceCode: b.referenceCode,
    status: b.status as BookingStatus,
    roomId: b.roomId,
    bookingType: b.bookingType as RatePlanType,
    startAt: new Date(b.startAt).toISOString(),
    endAt: new Date(b.endAt).toISOString(),
    bufferEndAt: new Date(b.bufferEndAt).toISOString(),
    baseAmountPaise: b.baseAmountPaise,
    discountPaise: b.discountPaise,
    walletUsedPaise: b.walletUsedPaise,
    gstPaise: b.gstPaise,
    totalAmountPaise: b.totalAmountPaise,
    holdExpiresAt: b.holdExpiresAt ? new Date(b.holdExpiresAt).toISOString() : null,
  };
}
