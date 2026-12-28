import type { PropertyDetailBundleResponse, PropertySummaryResponse } from '@letgethome/types';
import type { ActiveCouponItem, CollectionItemResponse } from './api-client';

function getInternalApiBase(): string {
  const origin = process.env.BACKEND_INTERNAL_URL?.trim() || 'http://127.0.0.1:4000';
  return `${origin.replace(/\/$/, '')}/api/v1`;
}

async function fetchServerJson<T>(
  path: string,
  revalidateSeconds = 60,
  tags?: string[],
): Promise<T | null> {
  try {
    const res = await fetch(`${getInternalApiBase()}${path}`, {
      next: { revalidate: revalidateSeconds, ...(tags ? { tags } : {}) },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface InitialHomeData {
  ok: boolean;
  stays: PropertySummaryResponse[];
  coupons: ActiveCouponItem[];
  collections: CollectionItemResponse[];
}

export async function fetchServerHomeData(): Promise<InitialHomeData> {
  const [staysRes, couponsRes, collectionsRes] = await Promise.all([
    fetchServerJson<{ items: PropertySummaryResponse[]; total: number }>('/properties?limit=12'),
    fetchServerJson<ActiveCouponItem[]>('/coupons/active'),
    fetchServerJson<CollectionItemResponse[]>('/collections'),
  ]);

  return {
    ok: staysRes !== null,
    stays: staysRes?.items ?? [],
    coupons: couponsRes ?? [],
    collections: collectionsRes ?? [],
  };
}

export function fetchServerPropertyBundle(slugOrId: string): Promise<PropertyDetailBundleResponse | null> {
  return fetchServerJson<PropertyDetailBundleResponse>(
    `/properties/${encodeURIComponent(slugOrId)}/bundle`,
    60,
    ['property-detail'],
  );
}
