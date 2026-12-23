import type { BookingStatus, RatePlanType, WalletLedgerEntryType } from '@letgethome/types';

export interface UpdateProfileDto {
  name?: string;
  phone?: string | null;
}

export interface CancelPreviewResponse {
  bookingId: string;
  status: BookingStatus;
  bookingType: RatePlanType;
  freeBeforeMinutes: number;
  freeCancellation: boolean;
  refundPaise: number;
  lateRefundBps: number;
  totalAmountPaise: number;
}

export interface WalletLedgerEntryResponse {
  id: string;
  entryType: WalletLedgerEntryType | string;
  amountPaise: number;
  referenceType: string | null;
  referenceId: string | null;
  description: string | null;
  createdAt: string;
}
