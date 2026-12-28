import type {
  BookingStatus,
  LedgerEntryType,
  OwnerStatus,
  PropertyStatus,
  PropertyType,
  RatePlanType,
} from './index.js';

export type DocumentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type PayoutStatus = 'PENDING' | 'PAID' | 'FAILED';

export interface CatalogMetaResponse {
  cities: Array<{ id: string; name: string; slug: string }>;
  areas: Array<{ id: string; cityId: string; name: string; slug: string }>;
  amenities: Array<{ id: string; code: string; label: string; icon: string; category: string }>;
}

export interface OwnerPropertyHighlight {
  iconKey: string;
  title: string;
  text: string;
}

export interface OwnerNearbyPlace {
  id: string;
  name: string;
  type: 'landmark' | 'transport' | 'airport' | 'hospital';
  distanceKm: number;
  sortOrder: number;
}

export interface OwnerPropertyFaq {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
}

export type OwnerJourneyStage =
  | 'AWAITING_APPROVAL'
  | 'COMPLETE_PROFILE_KYC'
  | 'READY_TO_ADD_PROPERTY'
  | 'PROPERTY_IN_REVIEW'
  | 'LIVE'
  | 'REJECTED'
  | 'SUSPENDED';

export interface OwnerChecklistItem {
  id: string;
  label: string;
  done: boolean;
  href: string;
  ctaLabel: string;
}

export interface OwnerNotificationItem {
  id: string;
  kind: 'ACCOUNT' | 'DOCUMENT' | 'PROPERTY' | 'BOOKING' | 'REVIEW';
  title: string;
  detail: string;
  createdAt: string;
  href: string;
}

export interface OwnerOverviewMetrics {
  todayCheckIns: number;
  todayCheckOuts: number;
  upcomingBookings: number;
  monthGrossPaise: number;
  monthNetEarningsPaise: number;
  occupancyPercent: number;
  pendingActionsCount: number;
  activePropertiesCount: number;
  pendingPropertiesCount: number;
  rejectedPropertiesCount: number;
}

export interface OwnerOverviewResponse {
  stage: OwnerJourneyStage;
  ownerStatus: OwnerStatus;
  rejectionReason: string | null;
  profileComplete: boolean;
  kycSubmitted: boolean;
  kycVerified: boolean;
  checklist: OwnerChecklistItem[];
  metrics: OwnerOverviewMetrics;
  upcomingList: OwnerBookingItem[];
  pendingActions: Array<{ id: string; label: string; href: string }>;
  notifications: OwnerNotificationItem[];
}

export interface OwnerBankDetails {
  accountHolder?: string;
  ifsc?: string;
  accountLast4?: string;
  maskedAccount?: string;
}

export interface OwnerProfileDetailResponse {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  businessName: string;
  status: OwnerStatus;
  rejectionReason: string | null;
  bankAccountJson: OwnerBankDetails | null;
  approvedAt: string | null;
}

export interface OwnerDocumentItem {
  id: string;
  ownerId: string;
  propertyId: string | null;
  propertyName: string | null;
  docType: string;
  storageKey: string;
  url: string;
  status: DocumentStatus;
  createdAt: string;
}

export interface OwnerBookingItem {
  id: string;
  referenceCode: string;
  status: BookingStatus;
  bookingType: RatePlanType;
  startAt: string;
  endAt: string;
  totalAmountPaise: number;
  commissionPaise: number;
  guestName: string;
  guestEmail: string;
  propertyId: string;
  propertyName: string;
  roomName: string;
}

export interface OwnerLedgerEntryItem {
  id: string;
  bookingId: string | null;
  bookingRef: string | null;
  payoutId: string | null;
  entryType: LedgerEntryType;
  amountPaise: number;
  description: string;
  createdAt: string;
}

export interface OwnerPayoutItem {
  id: string;
  totalPaise: number;
  status: PayoutStatus;
  referenceNo: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface OwnerEarningsBreakdown {
  grossPaise: number;
  commissionPaise: number;
  gstPaise: number;
  netPaise: number;
  pendingPayoutPaise: number;
  paidPayoutPaise: number;
  commissionBps: number;
  gstRateBps: number;
}

export interface OwnerLedgerResponse {
  netBalancePaise: number;
  summary: OwnerEarningsBreakdown;
  entries: OwnerLedgerEntryItem[];
  payouts: OwnerPayoutItem[];
}

export interface OwnerReviewItem {
  id: string;
  bookingId: string;
  propertyId: string;
  propertyName: string;
  guestName: string;
  rating: number;
  comment: string | null;
  ownerReply: string | null;
  ownerRepliedAt: string | null;
  createdAt: string;
}

export interface OwnerPropertySummary {
  id: string;
  referenceCode: string;
  name: string;
  type: PropertyType;
  description: string;
  addressLine: string;
  cityId: string;
  areaId: string;
  lat: number;
  lng: number;
  status: PropertyStatus;
  verified: boolean;
  rejectionReason: string | null;
  checkinTime: string | null;
  checkoutTime: string | null;
  starClass: number | null;
  starClassConfirmed: boolean;
  googlePlaceId?: string | null;
  googlePlaceIdConfirmed?: boolean;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  yearOpened: number | null;
  totalRooms: number | null;
  about: string | null;
  highlights: OwnerPropertyHighlight[] | null;
  languagesSpoken: string[];
  breakfastPricePaise: number | null;
  wifiFeePaise: number;
  announcements: string | null;
  houseRules: string | null;
  policyNotes: string | null;
  city: { id: string; name: string; slug: string };
  area: { id: string; name: string; slug: string };
  photos: Array<{ id: string; storageKey: string; url: string; isCover: boolean; sortOrder: number }>;
  amenities: Array<{ amenityId: string; amenity: { id: string; code: string; label: string; category?: string } }>;
  nearbyPlaces?: OwnerNearbyPlace[];
  faqs?: OwnerPropertyFaq[];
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
    isActive: boolean;
    amenities?: Array<{ amenityId: string; amenity: { id: string; code: string; label: string } }>;
    photos: Array<{ id: string; url: string; isCover: boolean; sortOrder: number }>;
    ratePlans: Array<{
      id: string;
      type: RatePlanType;
      slotHours: number | null;
      minHours: number | null;
      pricePaise: number;
      activeDays: number[];
      isActive: boolean;
    }>;
    blocks: Array<{ id: string; startAt: string; endAt: string; reason: string | null }>;
  }>;
}
