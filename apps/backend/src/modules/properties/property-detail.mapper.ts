import type { PropertyHighlightItem, PropertySummaryResponse, StayAmenityItem } from '@letgethome/types';
import { buildReviewSummary, groupAmenitiesByCategory } from './property-summary.mapper.js';

export function formatPublicPropertyDetail(
  property: {
    id: string;
    referenceCode: string;
    name: string;
    type: string;
    description: string;
    about: string | null;
    highlights: unknown;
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
    starClassConfirmed: boolean;
    googlePlaceId?: string | null;
    googlePlaceIdConfirmed?: boolean;
    bedrooms: number;
    bathrooms: number;
    areaSqft: number;
    yearOpened: number | null;
    totalRooms: number | null;
    city: { id: string; name: string; slug: string };
    area: { id: string; name: string; slug: string };
    owner: {
      businessName: string;
      createdAt: Date;
      user: { name: string };
      _count: { properties: number };
    };
    photos: Array<{ id: string; url: string; caption?: string | null; isCover: boolean }>;
    amenities: Array<{ amenity: { id: string; code: string; label: string; icon: string; category: string } }>;
    nearbyPlaces: Array<{ id: string; name: string; type: string; distanceKm: number }>;
    faqs: Array<{ id: string; question: string; answer: string }>;
    reviews: Array<{
      rating: number;
      cleanliness: number | null;
      location: number | null;
      value: number | null;
      facilities: number | null;
      service: number | null;
    }>;
    rooms: Array<{
      id: string;
      name: string;
      roomType: string;
      maxGuests: number;
      bedSummary: string;
      bathSummary: string;
      sizeSqm: number | null;
      viewTags: string[];
      hasKitchen: boolean;
      hasBalcony: boolean;
      bathroomCount: number;
      photos: Array<{ id: string; url: string }>;
      ratePlans: Array<{
        id: string;
        type: string;
        slotHours: number | null;
        minHours: number | null;
        pricePaise: number;
        activeDays: number[];
      }>;
      amenities: Array<{ amenity: { code: string; label: string; icon: string; category: string } }>;
    }>;
  },
  ownerReviewCount: number,
  otherOwnerProperties: PropertySummaryResponse[] = [],
) {
  const {
    reviews,
    starClassConfirmed,
    starClass,
    googlePlaceIdConfirmed,
    googlePlaceId,
    owner,
    amenities,
    ...rest
  } = property;
  const confirmedPlaceId = googlePlaceIdConfirmed && googlePlaceId ? googlePlaceId : null;
  const amenityItems: StayAmenityItem[] = amenities.map((a) => ({
    code: a.amenity.code,
    label: a.amenity.label,
    icon: a.amenity.icon,
    category: a.amenity.category,
  }));
  const reviewSummary = buildReviewSummary(reviews, true);
  const highlights = Array.isArray(property.highlights)
    ? (property.highlights as PropertyHighlightItem[])
    : [];

  return {
    ...rest,
    starClass: starClassConfirmed && typeof starClass === 'number' ? starClass : null,
    googlePlaceId: confirmedPlaceId,
    googleMapsUrl: confirmedPlaceId
      ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(confirmedPlaceId)}`
      : null,
    highlights,
    amenities: amenities.map((a) => ({
      amenity: { id: a.amenity.id, code: a.amenity.code, label: a.amenity.label, icon: a.amenity.icon, category: a.amenity.category },
    })),
    groupedAmenities: groupAmenitiesByCategory(amenityItems),
    policies: {
      checkinTime: property.checkinTime,
      checkoutTime: property.checkoutTime,
      houseRules: property.houseRules,
      breakfastPricePaise: property.breakfastPricePaise,
      wifiFeePaise: property.wifiFeePaise,
      announcements: property.announcements,
      policyNotes: property.policyNotes,
    },
    hostCard: {
      ownerName: owner.businessName || owner.user.name,
      joinedAt: owner.createdAt.toISOString(),
      propertyCount: owner._count.properties,
      reviewCount: ownerReviewCount,
    },
    rooms: property.rooms.map((r) => ({
      ...r,
      roomAmenities: r.amenities.map((ra) => ra.amenity),
    })),
    otherOwnerProperties,
    ...(reviewSummary ? { reviewSummary } : {}),
  };
}
