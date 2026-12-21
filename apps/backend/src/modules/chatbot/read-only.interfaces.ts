import type { PropertyAvailabilityResponse, RatePlanType, SearchStaysResponse } from '@letgethome/types';

export const CHAT_SEARCH_READER = Symbol('CHAT_SEARCH_READER');
export const CHAT_AVAILABILITY_READER = Symbol('CHAT_AVAILABILITY_READER');
export const CHAT_PROPERTY_READER = Symbol('CHAT_PROPERTY_READER');

export interface SearchReader {
  searchStays(query: { q?: string; type?: RatePlanType; limit?: number }): Promise<SearchStaysResponse>;
}

export interface AvailabilityReader {
  getPropertyAvailability(
    slugOrId: string,
    query: { type: RatePlanType; startAt?: string; hours?: number; checkInDate?: string; checkOutDate?: string; guests?: number },
  ): Promise<PropertyAvailabilityResponse>;
}

export interface PropertyReader {
  getPublicProperty(slugOrId: string): Promise<{
    id: string;
    referenceCode: string;
    name: string;
    verified: boolean;
    city: { name: string };
    area: { name: string };
    rooms: Array<{ id: string; name: string; maxGuests: number; ratePlans: Array<{ id: string }> }>;
  }>;
}
