import type {
  OwnerBookingItem,
  OwnerLedgerResponse,
  OwnerOverviewResponse,
  OwnerReviewItem,
} from '@letgethome/types';
import { apiFetch } from './api-client';

function authHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}

export function fetchOwnerOverview(accessToken: string) {
  return apiFetch<OwnerOverviewResponse>('/owner/overview', {
    headers: authHeaders(accessToken),
  });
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

export function fetchOwnerBookings(
  accessToken: string,
  filters?: { status?: string; propertyId?: string; q?: string },
) {
  const qs = new URLSearchParams();
  if (filters?.status) qs.set('status', filters.status);
  if (filters?.propertyId) qs.set('propertyId', filters.propertyId);
  if (filters?.q?.trim()) qs.set('q', filters.q.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<OwnerBookingItem[]>(`/owner/bookings${suffix}`, {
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
