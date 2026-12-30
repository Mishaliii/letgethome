import type {
  AdminAuditLogItem,
  AdminBookingListItem,
  AdminCollectionItem,
  AdminFeaturedPropertyItem,
  AdminPaymentLedgerItem,
  AdminPayoutPreviewItem,
  AdminSystemStatusResponse,
  AdminUserDetailResponse,
  AdminUserListItem,
  RatePlanType,
  UserRole,
} from '@letgethome/types';
import { apiFetch } from './api-client';

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export function requestAdminOwnerDocuments(
  ownerId: string,
  payload: { reason: string; documentTypes?: string[] },
  token: string,
) {
  return apiFetch(`/admin/owners/${encodeURIComponent(ownerId)}/request-documents`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function requestAdminPropertyChanges(propertyId: string, reason: string, token: string) {
  return apiFetch(`/admin/properties/${encodeURIComponent(propertyId)}/request-changes`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
}

export function fetchAdminUsersFiltered(
  params: { q?: string; role?: string; isActive?: string },
  token: string,
) {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.role) sp.set('role', params.role);
  if (params.isActive) sp.set('isActive', params.isActive);
  const qs = sp.toString();
  return apiFetch<AdminUserListItem[]>(`/admin/users${qs ? `?${qs}` : ''}`, {
    headers: authHeaders(token),
  });
}

export function fetchAdminUserDetail(userId: string, token: string) {
  return apiFetch<AdminUserDetailResponse>(`/admin/users/${encodeURIComponent(userId)}`, {
    headers: authHeaders(token),
  });
}

export function revokeAdminUserSessions(userId: string, reason: string | undefined, token: string) {
  return apiFetch<{ userId: string; revokedCount: number }>(
    `/admin/users/${encodeURIComponent(userId)}/revoke-sessions`,
    {
      method: 'POST',
      headers: authHeaders(token),
      body: JSON.stringify({ ...(reason ? { reason } : {}) }),
    },
  );
}

export function setAdminUserRole(
  userId: string,
  role: UserRole,
  reason: string | undefined,
  token: string,
) {
  return apiFetch(`/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ role, ...(reason ? { reason } : {}) }),
  });
}

export function fetchAdminBookingsFiltered(
  params: { status?: string; q?: string; from?: string; to?: string },
  token: string,
) {
  const sp = new URLSearchParams();
  if (params.status) sp.set('status', params.status);
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.from) sp.set('from', new Date(`${params.from}T00:00:00Z`).toISOString());
  if (params.to) sp.set('to', new Date(`${params.to}T23:59:59Z`).toISOString());
  const qs = sp.toString();
  return apiFetch<AdminBookingListItem[]>(`/admin/bookings${qs ? `?${qs}` : ''}`, {
    headers: authHeaders(token),
  });
}

export function cancelAdminBooking(bookingId: string, reason: string, token: string) {
  return apiFetch(`/admin/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
}

export function markAdminBookingNoShow(bookingId: string, reason: string | undefined, token: string) {
  return apiFetch(`/admin/bookings/${encodeURIComponent(bookingId)}/no-show`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ ...(reason ? { reason } : {}) }),
  });
}

export function fetchAdminPaymentsLedger(
  params: { kind?: 'ALL' | 'PAYMENT' | 'REFUND'; status?: string; q?: string },
  token: string,
) {
  const sp = new URLSearchParams();
  if (params.kind && params.kind !== 'ALL') sp.set('kind', params.kind);
  if (params.status) sp.set('status', params.status);
  if (params.q?.trim()) sp.set('q', params.q.trim());
  const qs = sp.toString();
  return apiFetch<AdminPaymentLedgerItem[]>(`/admin/payments-ledger${qs ? `?${qs}` : ''}`, {
    headers: authHeaders(token),
  });
}

export function fetchAdminPayoutsPreview(token: string) {
  return apiFetch<AdminPayoutPreviewItem[]>('/admin/payouts/preview', { headers: authHeaders(token) });
}

export function fetchAdminFeaturedProperties(token: string) {
  return apiFetch<AdminFeaturedPropertyItem[]>('/admin/featured', { headers: authHeaders(token) });
}

export function updateAdminFeaturedOrder(
  items: Array<{ propertyId: string; featuredOrder: number | null }>,
  token: string,
) {
  return apiFetch<AdminFeaturedPropertyItem[]>('/admin/featured', {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ items }),
  });
}

export function setAdminCollectionItems(collectionId: string, propertyIds: string[], token: string) {
  return apiFetch<AdminCollectionItem>(`/admin/collections/${encodeURIComponent(collectionId)}/items`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify({ propertyIds }),
  });
}

export function updateAdminCouponFull(
  id: string,
  payload: {
    discountType?: 'PERCENT' | 'FLAT_PAISE';
    value?: number;
    maxDiscountPaise?: number | null;
    minBookingPaise?: number;
    applicableType?: RatePlanType | null;
    maxUses?: number | null;
    perUserLimit?: number;
    validFrom?: string;
    validTo?: string;
    isActive?: boolean;
  },
  token: string,
) {
  return apiFetch(`/admin/coupons/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function fetchAdminAuditLogsFiltered(
  params: { action?: string; entityType?: string; q?: string; from?: string; to?: string },
  token: string,
) {
  const sp = new URLSearchParams();
  if (params.action?.trim()) sp.set('action', params.action.trim());
  if (params.entityType?.trim()) sp.set('entityType', params.entityType.trim());
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.from) sp.set('from', new Date(`${params.from}T00:00:00Z`).toISOString());
  if (params.to) sp.set('to', new Date(`${params.to}T23:59:59Z`).toISOString());
  const qs = sp.toString();
  return apiFetch<AdminAuditLogItem[]>(`/admin/audit-logs${qs ? `?${qs}` : ''}`, {
    headers: authHeaders(token),
  });
}

export function fetchAdminSystemStatus(token: string) {
  return apiFetch<AdminSystemStatusResponse>('/admin/system-status', {
    headers: authHeaders(token),
  });
}
