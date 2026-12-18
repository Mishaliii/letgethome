import type {
  AutocompleteResponse,
  PropertySummaryResponse,
  SearchStaysResponse,
} from '@letgethome/types';
import type { paths } from './api-schema';

export type ApiPaths = paths;

const API_BASE =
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

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${path}`);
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
