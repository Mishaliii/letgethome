import type {
  CancelBookingResponse,
  CancelPreviewResponse,
  GiftCardResponse,
  ReferralMeResponse,
  ReviewItem,
  RewardsMeResponse,
  UpdateProfileDto,
  UserProfileResponse,
  WalletLedgerEntryResponse,
  WishlistItem,
} from '@letgethome/types';
import { apiFetch } from './api-client';

export interface GuestBookingItem {
  id: string;
  referenceCode: string;
  status: 'HELD' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  bookingType: 'HOURLY' | 'DAILY';
  startAt: string;
  endAt: string;
  bufferEndAt: string;
  baseAmountPaise: number;
  discountPaise: number;
  walletUsedPaise: number;
  gstPaise: number;
  totalAmountPaise: number;
  holdExpiresAt: string | null;
  guestIdType: string | null;
  guestIdNumber: string | null;
  createdAt: string;
  room: {
    id: string;
    name: string;
    roomType: string;
    property: {
      id: string;
      referenceCode: string;
      name: string;
      type: string;
      addressLine: string;
      checkinTime: string | null;
      checkoutTime: string | null;
      verified: boolean;
      city?: { name: string };
      area?: { name: string };
      photos?: Array<{ url: string }>;
    };
  };
  review?: { id: string; rating: number; comment: string | null } | null;
}

function authHeaders(accessToken: string, extra?: Record<string, string>) {
  return { Authorization: `Bearer ${accessToken}`, ...(extra ?? {}) };
}

export function logoutAuthSession() {
  return apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' });
}

export function fetchMyProfile(accessToken: string) {
  return apiFetch<UserProfileResponse>('/users/me', { headers: authHeaders(accessToken) });
}

export function updateMyProfile(dto: UpdateProfileDto, accessToken: string) {
  return apiFetch<UserProfileResponse>('/users/me', {
    method: 'PATCH',
    headers: authHeaders(accessToken),
    body: JSON.stringify(dto),
  });
}

export function fetchMyBookings(accessToken: string) {
  return apiFetch<GuestBookingItem[]>('/bookings/me', { headers: authHeaders(accessToken) });
}

export function fetchBookingDetail(bookingId: string, accessToken: string) {
  return apiFetch<GuestBookingItem>(`/bookings/${encodeURIComponent(bookingId)}`, {
    headers: authHeaders(accessToken),
  });
}

export function fetchCancelPreview(bookingId: string, accessToken: string) {
  return apiFetch<CancelPreviewResponse>(
    `/bookings/${encodeURIComponent(bookingId)}/cancel-preview`,
    { headers: authHeaders(accessToken) },
  );
}

export function cancelBooking(
  bookingId: string,
  idempotencyKey: string,
  refundTo: 'ORIGINAL' | 'WALLET',
  accessToken: string,
) {
  return apiFetch<CancelBookingResponse>(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    headers: authHeaders(accessToken, { 'Idempotency-Key': idempotencyKey }),
    body: JSON.stringify({ refundTo }),
  });
}

export function submitBookingReview(
  payload: {
    bookingId: string;
    rating: number;
    guestType?: 'solo' | 'couple' | 'family' | 'group' | 'business';
    cleanliness?: number;
    location?: number;
    value?: number;
    facilities?: number;
    service?: number;
    comment?: string;
  },
  accessToken: string,
) {
  return apiFetch<ReviewItem>('/reviews', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function fetchWalletLedger(accessToken: string) {
  return apiFetch<WalletLedgerEntryResponse[]>('/wallet/ledger', {
    headers: authHeaders(accessToken),
  });
}

export function fetchMyRewards(accessToken: string) {
  return apiFetch<RewardsMeResponse>('/rewards/me', { headers: authHeaders(accessToken) });
}

export function fetchMyReferrals(accessToken: string) {
  return apiFetch<ReferralMeResponse>('/referrals/me', { headers: authHeaders(accessToken) });
}

export function applyReferralCode(code: string, accessToken: string) {
  return apiFetch<{ id: string; status: string; rewardPaise: number }>('/referrals/apply', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ code }),
  });
}

export function fetchWishlist(accessToken: string) {
  return apiFetch<WishlistItem[]>('/wishlist', { headers: authHeaders(accessToken) });
}

export function saveToWishlist(propertyId: string, accessToken: string) {
  return apiFetch<{ saved: boolean; propertyId: string }>(
    `/wishlist/${encodeURIComponent(propertyId)}`,
    { method: 'POST', headers: authHeaders(accessToken) },
  );
}

export function removeFromWishlist(propertyId: string, accessToken: string) {
  return apiFetch<{ removed: boolean }>(`/wishlist/${encodeURIComponent(propertyId)}`, {
    method: 'DELETE',
    headers: authHeaders(accessToken),
  });
}

export function fetchMyGiftCards(accessToken: string) {
  return apiFetch<GiftCardResponse[]>('/gift-cards/me', { headers: authHeaders(accessToken) });
}

export function purchaseGiftCard(
  payload: { amountPaise: number; recipientEmail: string },
  accessToken: string,
) {
  return apiFetch<GiftCardResponse>('/gift-cards', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function mockActivateGiftCard(cardId: string) {
  return apiFetch<{ id: string; status: string; code: string }>(
    `/gift-cards/${encodeURIComponent(cardId)}/mock-activate`,
    { method: 'POST' },
  );
}

export function redeemGiftCard(code: string, accessToken: string) {
  return apiFetch<{ cardId: string; amountPaise: number; balancePaise: number }>(
    '/gift-cards/redeem',
    {
      method: 'POST',
      headers: authHeaders(accessToken),
      body: JSON.stringify({ code }),
    },
  );
}
