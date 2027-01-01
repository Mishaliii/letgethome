import type {
  AdminBookingListItem,
  AdminDashboardResponse,
  AdminOwnerListItem,
  AdminPayoutListItem,
  AdminPropertyListItem,
  AdminUserListItem,
  RatePlanType,
} from '@letgethome/types';
import { apiFetch } from './api-client';

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export function fetchAdminDashboard(token: string) {
  return apiFetch<AdminDashboardResponse>('/admin/dashboard', { headers: authHeaders(token) });
}

export function fetchAdminOwners(token: string) {
  return apiFetch<AdminOwnerListItem[]>('/admin/owners', { headers: authHeaders(token) });
}

export function approveAdminOwner(ownerId: string, token: string) {
  return apiFetch(`/admin/owners/${encodeURIComponent(ownerId)}/approve`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
}

export function rejectAdminOwner(ownerId: string, reason: string, token: string) {
  return apiFetch(`/admin/owners/${encodeURIComponent(ownerId)}/reject`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
}

export function reopenAdminOwner(ownerId: string, reason: string, token: string) {
  return apiFetch(`/admin/owners/${encodeURIComponent(ownerId)}/reopen`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
}

export function suspendAdminOwner(ownerId: string, reason: string, token: string) {
  return apiFetch(`/admin/owners/${encodeURIComponent(ownerId)}/suspend`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
}

export function reinstateAdminOwner(ownerId: string, reason: string | undefined, token: string) {
  return apiFetch(`/admin/owners/${encodeURIComponent(ownerId)}/reinstate`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

export function verifyAdminDocument(docId: string, status: 'VERIFIED' | 'REJECTED', token: string) {
  return apiFetch(`/admin/documents/${encodeURIComponent(docId)}/verify`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ status }),
  });
}

export function fetchAdminProperties(token: string) {
  return apiFetch<AdminPropertyListItem[]>('/admin/properties', { headers: authHeaders(token) });
}

export function approveAdminProperty(propertyId: string, token: string) {
  return apiFetch(`/admin/properties/${encodeURIComponent(propertyId)}/approve`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
}

export function rejectAdminProperty(propertyId: string, reason: string, token: string) {
  return apiFetch(`/admin/properties/${encodeURIComponent(propertyId)}/reject`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
}

export function setAdminPropertyVerified(propertyId: string, verified: boolean, token: string) {
  return apiFetch(`/admin/properties/${encodeURIComponent(propertyId)}/verify`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ verified }),
  });
}

export function setAdminPropertyStarClass(
  propertyId: string,
  starClass: number | null,
  confirmed: boolean,
  token: string,
) {
  return apiFetch(`/admin/properties/${encodeURIComponent(propertyId)}/star-class`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ starClass, confirmed }),
  });
}

export function setAdminPropertyGooglePlace(
  propertyId: string,
  googlePlaceId: string | null,
  confirmed: boolean,
  token: string,
) {
  return apiFetch(`/admin/properties/${encodeURIComponent(propertyId)}/google-place`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ googlePlaceId, confirmed }),
  });
}

export function fetchAdminBookings(token: string, status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch<AdminBookingListItem[]>(`/admin/bookings${qs}`, { headers: authHeaders(token) });
}

export function createAdminManualBooking(
  payload: {
    guestEmail: string;
    roomId: string;
    ratePlanId: string;
    type: RatePlanType;
    startAt?: string;
    hours?: number;
    checkInDate?: string;
    checkOutDate?: string;
  },
  token: string,
) {
  return apiFetch('/admin/bookings/manual', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function issueAdminRefund(
  bookingId: string,
  payload: { amountPaise: number; refundTo: 'ORIGINAL' | 'WALLET'; reason: string; cancelBooking: boolean },
  token: string,
) {
  return apiFetch(`/admin/bookings/${encodeURIComponent(bookingId)}/refund`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function fetchAdminPayouts(token: string) {
  return apiFetch<AdminPayoutListItem[]>('/admin/payouts', { headers: authHeaders(token) });
}

export function runAdminPayoutBatch(token: string) {
  return apiFetch<AdminPayoutListItem[]>('/admin/payouts/run', {
    method: 'POST',
    headers: authHeaders(token),
  });
}

export function markAdminPayoutPaid(payoutId: string, referenceNo: string, token: string) {
  return apiFetch(`/admin/payouts/${encodeURIComponent(payoutId)}/paid`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ referenceNo }),
  });
}

export function fetchAdminUsers(token: string) {
  return apiFetch<AdminUserListItem[]>('/admin/users', { headers: authHeaders(token) });
}

export function setAdminUserStatus(userId: string, isActive: boolean, token: string) {
  return apiFetch(`/admin/users/${encodeURIComponent(userId)}/status`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ isActive }),
  });
}
