import type {
  OwnerBookingItem,
  OwnerLedgerResponse,
  OwnerReviewItem,
} from '@letgethome/types';
import { apiFetch } from './api-client';

function authHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}

export function createRoomBlock(
  roomId: string,
  payload: { startAt: string; endAt: string; reason?: string },
  accessToken: string,
) {
  return apiFetch(`/owner/rooms/${encodeURIComponent(roomId)}/blocks`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function deleteRoomBlock(blockId: string, accessToken: string) {
  return apiFetch(`/owner/blocks/${encodeURIComponent(blockId)}`, {
    method: 'DELETE',
    headers: authHeaders(accessToken),
  });
}

export function fetchOwnerBookings(accessToken: string) {
  return apiFetch<OwnerBookingItem[]>('/owner/bookings', {
    headers: authHeaders(accessToken),
  });
}

export function completeOwnerBooking(bookingId: string, accessToken: string) {
  return apiFetch(`/bookings/${encodeURIComponent(bookingId)}/complete`, {
    method: 'POST',
    headers: authHeaders(accessToken),
  });
}

export function fetchOwnerLedger(accessToken: string) {
  return apiFetch<OwnerLedgerResponse>('/owner/ledger', {
    headers: authHeaders(accessToken),
  });
}

export function fetchOwnerReviews(accessToken: string) {
  return apiFetch<OwnerReviewItem[]>('/owner/reviews', {
    headers: authHeaders(accessToken),
  });
}

export function replyOwnerReview(reviewId: string, reply: string, accessToken: string) {
  return apiFetch(`/owner/reviews/${encodeURIComponent(reviewId)}/reply`, {
    method: 'PATCH',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ reply }),
  });
}
