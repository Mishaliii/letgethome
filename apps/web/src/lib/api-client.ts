import type {
  AuthResponse,
  AutocompleteResponse,
  BookingResponse,
  CatalogMetaResponse,
  GoogleReviewsResponse,
  PaymentConfigResponse,
  PaymentOrderResponse,
  PropertyAvailabilityResponse,
  PropertyDetailBundleResponse,
  PropertyDetailResponse,
  PropertyDetailRoom,
  PropertyNoteResponse,
  PropertyReviewsResponse,
  PropertySummaryResponse,
  QuoteRequestDto,
  QuoteResponse,
  SearchStaysResponse,
  WalletResponse,
} from '@letgethome/types';
import type { paths } from './api-schema';

export type { PropertyDetailResponse, PropertyDetailRoom };

export type ApiPaths = paths;

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window === 'undefined' && process.env.BACKEND_INTERNAL_URL
    ? `${process.env.BACKEND_INTERNAL_URL.replace(/\/$/, '')}/api/v1`
    : '/api/v1');

export interface ActiveCouponItem {
  id: string;
  code: string;
  discountType: 'PERCENT' | 'FLAT_PAISE';
  value: number;
  maxDiscountPaise: number | null;
  minBookingPaise: number;
  validTo: string;
}

export interface CollectionItemResponse {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  items: Array<{
    property: {
      id: string;
      referenceCode: string;
      name: string;
      verified: boolean;
      city: { name: string };
      area: { name: string };
      photos: Array<{ url: string }>;
    };
  }>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Record<string, string>,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = (init?.headers ?? {}) as Record<string, string>;
  const hasBearer = Boolean(headers.Authorization || headers.authorization);
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    if (res.status === 401 && hasBearer && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lgh:session-expired'));
    }
    let msg = `API ${res.status}: ${path}`;
    let fieldErrors: Record<string, string> | undefined;
    let retryAfterSeconds: number | undefined;
    try {
      const errBody = (await res.json()) as {
        message?: string | string[];
        fieldErrors?: Record<string, string>;
        retryAfterSeconds?: number;
      };
      if (Array.isArray(errBody.message)) msg = errBody.message.join(', ');
      else if (errBody.message) msg = errBody.message;
      fieldErrors = errBody.fieldErrors;
      if (typeof errBody.retryAfterSeconds === 'number') {
        retryAfterSeconds = errBody.retryAfterSeconds;
      }
    } catch {
      // ignore json parse failure
    }
    throw new ApiError(msg, res.status, fieldErrors, retryAfterSeconds);
  }
  return res.json() as Promise<T>;
}

export function fetchFeaturedStays(city?: string, limit = 6) {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (city) qs.set('city', city);
  return apiFetch<{ items: PropertySummaryResponse[]; total: number }>(`/properties?${qs.toString()}`);
}

export function fetchSearchStays(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  return apiFetch<SearchStaysResponse>(`/search?${qs.toString()}`);
}

export function fetchPropertyDetail(slugOrId: string) {
  return apiFetch<PropertyDetailResponse>(`/properties/${encodeURIComponent(slugOrId)}`);
}

export function fetchPropertyBundle(slugOrId: string) {
  return apiFetch<PropertyDetailBundleResponse>(`/properties/${encodeURIComponent(slugOrId)}/bundle`);
}

export function fetchPropertyAvailability(
  slugOrId: string,
  params: Record<string, string | number | undefined>,
) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  return apiFetch<PropertyAvailabilityResponse>(
    `/properties/${encodeURIComponent(slugOrId)}/availability?${qs.toString()}`,
  );
}

export function fetchPropertyReviews(
  slugOrId: string,
  params?: { guestType?: string; roomType?: string; topic?: string; sort?: string; page?: number; limit?: number },
) {
  const qs = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<PropertyReviewsResponse>(`/properties/${encodeURIComponent(slugOrId)}/reviews${suffix}`);
}

export function fetchPropertyNote(slugOrId: string, accessToken: string) {
  return apiFetch<PropertyNoteResponse>(`/properties/${encodeURIComponent(slugOrId)}/note`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function savePropertyNote(slugOrId: string, note: string, accessToken: string) {
  return apiFetch<PropertyNoteResponse>(`/properties/${encodeURIComponent(slugOrId)}/note`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ note }),
  });
}

export function fetchSimilarStays(slugOrId: string) {
  return apiFetch<PropertySummaryResponse[]>(`/properties/${encodeURIComponent(slugOrId)}/similar`);
}

export type QuoteRequestPayload = Omit<QuoteRequestDto, 'type'> & {
  type: 'HOURLY' | 'DAILY' | QuoteRequestDto['type'];
};

export function fetchBookingQuote(dto: QuoteRequestPayload, accessToken?: string | null) {
  return apiFetch<QuoteResponse>('/bookings/quote', {
    method: 'POST',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    body: JSON.stringify(dto),
  });
}

export function createBookingHold(
  dto: QuoteRequestPayload,
  idempotencyKey: string,
  accessToken: string,
) {
  return apiFetch<BookingResponse>('/bookings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(dto),
  });
}

export function fetchPaymentConfig() {
  return apiFetch<PaymentConfigResponse>('/payments/config');
}

export function createPaymentOrder(bookingId: string, accessToken: string) {
  return apiFetch<PaymentOrderResponse>('/payments/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ bookingId }),
  });
}

export function completeMockPayment(providerOrderId: string) {
  return apiFetch<{ ok: boolean; bookingId: string; status: string }>(
    `/payments/mock/success/${encodeURIComponent(providerOrderId)}`,
  );
}

export function captureGuestId(
  bookingId: string,
  payload: { guestIdType: string; guestIdNumber: string },
  accessToken: string,
) {
  return apiFetch<{ id: string; guestIdType: string; guestIdNumber: string }>(
    `/bookings/${encodeURIComponent(bookingId)}/guest-id`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    },
  );
}

export function requestOtp(email: string) {
  return apiFetch<{ message: string; expiresInMinutes: number; demoCode?: string }>('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function verifyOtp(email: string, code: string, name?: string) {
  return apiFetch<AuthResponse>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ email, code, ...(name ? { name } : {}) }),
  });
}

export async function refreshAuthSession(): Promise<AuthResponse | null> {
  try {
    return await apiFetch<AuthResponse>('/auth/refresh', { method: 'POST' });
  } catch {
    return null;
  }
}

export function fetchWallet(accessToken: string) {
  return apiFetch<WalletResponse>('/wallet', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function fetchActiveCoupons() {
  return apiFetch<ActiveCouponItem[]>('/coupons/active');
}

export function fetchCollections() {
  return apiFetch<CollectionItemResponse[]>('/collections');
}

export function fetchAutocomplete(q: string) {
  const qs = new URLSearchParams({ q });
  return apiFetch<AutocompleteResponse>(`/search/autocomplete?${qs.toString()}`);
}

export function fetchCatalogMeta() {
  return apiFetch<CatalogMetaResponse>('/properties/meta');
}

export function submitCallbackRequest(payload: {
  name: string;
  phone: string;
  city?: string;
  topic?: string;
  source?: 'HOME_FORM' | 'FOOTER' | 'CHATBOT';
}) {
  return apiFetch<{ id: string; status: string }>('/callbacks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchGoogleReviews(slugOrId: string) {
  return apiFetch<GoogleReviewsResponse>(`/properties/${encodeURIComponent(slugOrId)}/google-reviews`);
}
