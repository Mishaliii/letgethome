import type { PaginatedResponse, PropertyType, RatePlanType } from './index.js';
import type { ReviewSummary } from './social.js';

export interface StayAmenityItem {
  code: string;
  label: string;
  icon: string;
  category: string;
}

export interface PropertyHighlightItem {
  iconKey: string;
  title: string;
  text: string;
}

export interface NearbyPlaceItem {
  id: string;
  name: string;
  type: string;
  distanceKm: number;
}

export interface PropertyFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface GroupedAmenitiesSection {
  category: string;
  items: StayAmenityItem[];
}

export interface ReviewSubScores {
  cleanliness: number | null;
  location: number | null;
  value: number | null;
  facilities: number | null;
  service: number | null;
}

export interface HostCardSummary {
  ownerName: string;
  joinedAt: string;
  propertyCount: number;
  reviewCount: number;
}

export interface PropertyPoliciesSummary {
  checkinTime: string | null;
  checkoutTime: string | null;
  houseRules: string | null;
  breakfastPricePaise: number | null;
  wifiFeePaise: number;
  announcements: string | null;
  policyNotes: string | null;
}

export interface PropertySummaryResponse {
  id: string;
  referenceCode: string;
  name: string;
  type: PropertyType;
  cityName: string;
  areaName: string;
  verified: boolean;
  starClass: number | null;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  maxGuests: number;
  shortDescription: string;
  topAmenities: StayAmenityItem[];
  amenitiesCount: number;
  hasHourly: boolean;
  hasDaily: boolean;
  coverPhotoUrl: string | null;
  minHourlyPaise: number | null;
  minDailyPaise: number | null;
  reviewSummary?: ReviewSummary;
}

export interface SearchStayItem extends PropertySummaryResponse {
  lat: number;
  lng: number;
  distanceKm: number | null;
}

export type SearchStaysResponse = PaginatedResponse<SearchStayItem>;

export interface AvailableRatePlanItem {
  id: string;
  type: RatePlanType;
  slotHours: number | null;
  minHours: number | null;
  pricePaise: number;
}

export interface AvailableRoomItem {
  roomId: string;
  name: string;
  roomType: string;
  maxGuests: number;
  ratePlans: AvailableRatePlanItem[];
}
