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

export interface PropertyDetailRoom {
  id: string;
  name: string;
  roomType: string;
  maxGuests: number;
  bedSummary: string | null;
  bathSummary: string | null;
  sizeSqm: number | null;
  viewTags: string[];
  hasKitchen: boolean;
  hasBalcony: boolean;
  bathroomCount: number;
  roomAmenities: StayAmenityItem[];
  photos: Array<{ id: string; url: string }>;
  ratePlans: Array<{
    id: string;
    type: 'HOURLY' | 'DAILY';
    slotHours: number | null;
    minHours: number | null;
    pricePaise: number;
    activeDays: number[];
  }>;
}

export interface PropertyDetailResponse {
  id: string;
  referenceCode: string;
  name: string;
  type: 'HOTEL' | 'VILLA' | 'HOMESTAY' | 'APARTMENT' | 'RESORT';
  description: string | null;
  about: string | null;
  highlights: PropertyHighlightItem[];
  languagesSpoken: string[];
  addressLine: string;
  checkinTime: string | null;
  checkoutTime: string | null;
  houseRules: string | null;
  breakfastPricePaise: number | null;
  wifiFeePaise: number;
  announcements: string | null;
  policyNotes: string | null;
  lat: number;
  lng: number;
  verified: boolean;
  starClass: number | null;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  yearOpened: number | null;
  totalRooms: number | null;
  city: { id: string; name: string; slug: string };
  area: { id: string; name: string; slug: string };
  photos: Array<{ id: string; url: string; caption: string | null; isCover: boolean }>;
  amenities: Array<{ amenity: { id: string; code: string; label: string; icon: string; category: string } }>;
  groupedAmenities: GroupedAmenitiesSection[];
  nearbyPlaces: NearbyPlaceItem[];
  faqs: PropertyFaqItem[];
  policies: PropertyPoliciesSummary;
  hostCard: HostCardSummary;
  otherOwnerProperties: PropertySummaryResponse[];
  rooms: PropertyDetailRoom[];
  reviewSummary?: ReviewSummary;
}

export interface PropertyDetailBundleResponse {
  property: PropertyDetailResponse;
  reviews: import('./social.js').PropertyReviewsResponse;
  similar: PropertySummaryResponse[];
}
