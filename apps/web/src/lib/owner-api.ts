import type {
  AuthResponse,
  CatalogMetaResponse,
  OwnerBookingItem,
  OwnerDocumentItem,
  OwnerLedgerResponse,
  OwnerProfileDetailResponse,
  OwnerPropertySummary,
  OwnerReviewItem,
  PropertyType,
  RatePlanType,
  UploadedFileResponse,
} from '@letgethome/types';
import { API_BASE, ApiError, apiFetch } from './api-client';

function authHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}

export function verifyOwnerOtp(payload: {
  email: string;
  code: string;
  name?: string;
  businessName?: string;
}) {
  return apiFetch<AuthResponse>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ ...payload, role: 'OWNER' }),
  });
}

export function fetchCatalogMeta() {
  return apiFetch<CatalogMetaResponse>('/properties/meta');
}

export function fetchOwnerProfile(accessToken: string) {
  return apiFetch<OwnerProfileDetailResponse>('/owner/profile', {
    headers: authHeaders(accessToken),
  });
}

export function updateOwnerProfile(
  payload: {
    name?: string;
    phone?: string;
    businessName?: string;
    bankAccountJson?: Record<string, string>;
  },
  accessToken: string,
) {
  return apiFetch<OwnerProfileDetailResponse>('/owner/profile', {
    method: 'PATCH',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function fetchOwnerDocuments(accessToken: string) {
  return apiFetch<OwnerDocumentItem[]>('/owner/documents', {
    headers: authHeaders(accessToken),
  });
}

export function createOwnerDocument(
  payload: { propertyId?: string; docType: string; storageKey: string },
  accessToken: string,
) {
  return apiFetch<OwnerDocumentItem>('/owner/documents', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export async function uploadOwnerFile(
  file: File,
  folder: 'stays' | 'docs',
  accessToken: string,
): Promise<UploadedFileResponse> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/files/upload?folder=${folder}`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(accessToken),
    body: form,
  });
  if (!res.ok) {
    let msg = `Upload failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) msg = body.message;
    } catch {
      // ignore json parse
    }
    throw new ApiError(msg, res.status);
  }
  return res.json() as Promise<UploadedFileResponse>;
}

export function fetchOwnerProperties(accessToken: string) {
  return apiFetch<OwnerPropertySummary[]>('/owner/properties', {
    headers: authHeaders(accessToken),
  });
}

export function createOwnerProperty(
  payload: {
    name: string;
    type: PropertyType;
    description: string;
    addressLine: string;
    cityId: string;
    areaId: string;
    lat: number;
    lng: number;
    checkinTime?: string;
    checkoutTime?: string;
  },
  accessToken: string,
) {
  return apiFetch<OwnerPropertySummary>('/owner/properties', {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function updateOwnerProperty(
  id: string,
  payload: Partial<{
    name: string;
    type: PropertyType;
    description: string;
    addressLine: string;
    lat: number;
    lng: number;
    checkinTime: string;
    checkoutTime: string;
  }>,
  accessToken: string,
) {
  return apiFetch<OwnerPropertySummary>(`/owner/properties/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function setOwnerAmenities(propertyId: string, amenityIds: string[], accessToken: string) {
  return apiFetch(`/owner/properties/${encodeURIComponent(propertyId)}/amenities`, {
    method: 'PUT',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ amenityIds }),
  });
}

export function submitOwnerProperty(propertyId: string, accessToken: string) {
  return apiFetch<OwnerPropertySummary>(`/owner/properties/${encodeURIComponent(propertyId)}/submit`, {
    method: 'POST',
    headers: authHeaders(accessToken),
  });
}

export function attachPropertyPhoto(
  propertyId: string,
  payload: { storageKey: string; url: string; sortOrder?: number; isCover?: boolean },
  accessToken: string,
) {
  return apiFetch(`/owner/properties/${encodeURIComponent(propertyId)}/photos`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function setCoverPhoto(photoId: string, target: 'property' | 'room', accessToken: string) {
  return apiFetch(`/owner/photos/${encodeURIComponent(photoId)}/cover`, {
    method: 'PATCH',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ target }),
  });
}

export function createOwnerRoom(
  propertyId: string,
  payload: { name: string; roomType: string; maxGuests: number; bedSummary: string; bathSummary: string },
  accessToken: string,
) {
  return apiFetch(`/owner/properties/${encodeURIComponent(propertyId)}/rooms`, {
    method: 'POST',
    headers: authHeaders(accessToken),
    body: JSON.stringify(payload),
  });
}

export function setRoomRatePlans(
  roomId: string,
  plans: Array<{
    type: RatePlanType;
    slotHours?: number;
    minHours?: number;
    pricePaise: number;
    activeDays: number[];
    isActive?: boolean;
  }>,
  accessToken: string,
) {
  return apiFetch(`/owner/rooms/${encodeURIComponent(roomId)}/rate-plans`, {
    method: 'PUT',
    headers: authHeaders(accessToken),
    body: JSON.stringify({ plans }),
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
