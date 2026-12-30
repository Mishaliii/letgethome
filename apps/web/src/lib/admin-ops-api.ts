import type {
  AdminAuditLogItem,
  AdminBannerItem,
  AdminCallbacksResponse,
  AdminChatSessionItem,
  AdminCollectionItem,
  AdminCouponItem,
  AdminGiftCardItem,
  AdminReviewItem,
  CallbackStatusType,
  FaqItem,
  RatePlanType,
  ReviewItem,
} from '@letgethome/types';
import { apiFetch } from './api-client';

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export function fetchAdminCoupons(token: string) {
  return apiFetch<AdminCouponItem[]>('/admin/coupons', { headers: authHeaders(token) });
}

export function createAdminCoupon(
  payload: {
    code: string;
    discountType: 'PERCENT' | 'FLAT_PAISE';
    value: number;
    maxDiscountPaise?: number | null;
    minBookingPaise?: number;
    applicableType?: RatePlanType | null;
    validFrom: string;
    validTo: string;
    isActive?: boolean;
  },
  token: string,
) {
  return apiFetch<AdminCouponItem>('/admin/coupons', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function toggleAdminCoupon(id: string, isActive: boolean, token: string) {
  return apiFetch(`/admin/coupons/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ isActive }),
  });
}

export function fetchAdminGiftCards(token: string) {
  return apiFetch<AdminGiftCardItem[]>('/admin/gift-cards', { headers: authHeaders(token) });
}

export function voidAdminGiftCard(id: string, token: string) {
  return apiFetch(`/admin/gift-cards/${encodeURIComponent(id)}/void`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
}

export function fetchAdminCollections(token: string) {
  return apiFetch<AdminCollectionItem[]>('/admin/collections', { headers: authHeaders(token) });
}

export function createAdminCollection(
  payload: { slug: string; title: string; subtitle?: string; sortOrder?: number },
  token: string,
) {
  return apiFetch<AdminCollectionItem>('/admin/collections', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function updateAdminCollection(
  id: string,
  payload: { title?: string; subtitle?: string; isActive?: boolean },
  token: string,
) {
  return apiFetch(`/admin/collections/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function fetchAdminBanners(token: string) {
  return apiFetch<AdminBannerItem[]>('/admin/banners', { headers: authHeaders(token) });
}

export function createAdminBanner(
  payload: { title: string; subtitle?: string; imageKey: string; targetUrl: string; sortOrder?: number },
  token: string,
) {
  return apiFetch<AdminBannerItem>('/admin/banners', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function deleteAdminBanner(id: string, token: string) {
  return apiFetch(`/admin/banners/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export function fetchAdminCallbacks(token: string, status?: CallbackStatusType) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch<AdminCallbacksResponse>(`/admin/callbacks${qs}`, { headers: authHeaders(token) });
}

export function updateAdminCallback(
  id: string,
  payload: { status?: CallbackStatusType; notes?: string },
  token: string,
) {
  return apiFetch(`/admin/callbacks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function fetchAdminChatSessions(token: string) {
  return apiFetch<AdminChatSessionItem[]>('/admin/chat/sessions', { headers: authHeaders(token) });
}

export function fetchAdminFaqs(token: string) {
  return apiFetch<FaqItem[]>('/admin/faqs', { headers: authHeaders(token) });
}

export function createAdminFaq(payload: { slug: string; category: string; question: string; answer: string }, token: string) {
  return apiFetch<FaqItem>('/admin/faqs', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export function deleteAdminFaq(id: string, token: string) {
  return apiFetch(`/admin/faqs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export function fetchAdminSettings(token: string) {
  return apiFetch<Array<{ key: string; value: unknown }>>('/admin/settings', { headers: authHeaders(token) });
}

export function updateAdminSettings(settings: Record<string, unknown>, token: string) {
  return apiFetch('/admin/settings', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify({ settings }),
  });
}

export function fetchAdminCities(token: string) {
  return apiFetch<Array<{ id: string; name: string; slug: string; isActive: boolean; areas: Array<{ id: string; name: string; slug: string }> }>>(
    '/admin/cities',
    { headers: authHeaders(token) },
  );
}

export function createAdminCity(payload: { name: string; slug: string }, token: string) {
  return apiFetch('/admin/cities', { method: 'POST', headers: authHeaders(token), body: JSON.stringify(payload) });
}

export function createAdminArea(payload: { cityId: string; name: string; slug: string }, token: string) {
  return apiFetch('/admin/areas', { method: 'POST', headers: authHeaders(token), body: JSON.stringify(payload) });
}

export function fetchAdminAmenities(token: string) {
  return apiFetch<Array<{ id: string; code: string; label: string; icon: string; category: string }>>('/admin/amenities', {
    headers: authHeaders(token),
  });
}

export function createAdminAmenity(
  payload: { code: string; label: string; icon: string; category: string },
  token: string,
) {
  return apiFetch('/admin/amenities', { method: 'POST', headers: authHeaders(token), body: JSON.stringify(payload) });
}

export function fetchAdminAuditLogs(token: string) {
  return apiFetch<AdminAuditLogItem[]>('/admin/audit-logs', { headers: authHeaders(token) });
}

export function fetchAdminReviews(token: string) {
  return apiFetch<AdminReviewItem[]>('/admin/reviews', { headers: authHeaders(token) });
}

export function setAdminReviewVisibility(
  id: string,
  isHidden: boolean,
  reason: string | undefined,
  token: string,
) {
  return apiFetch<ReviewItem>(`/admin/reviews/${encodeURIComponent(id)}/visibility`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ isHidden, ...(reason ? { reason } : {}) }),
  });
}
