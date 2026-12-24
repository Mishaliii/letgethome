import type { ReviewSubScores } from './listing.js';

export interface ReviewSummary {
  averageRating: number;
  count: number;
  label?: string;
  subScores?: ReviewSubScores;
}

export interface ReviewItem {
  id: string;
  bookingId: string;
  propertyId: string;
  guestName: string;
  guestFirstName?: string;
  roomType?: string | null;
  lengthOfStay?: string | null;
  title?: string | null;
  guestType?: string | null;
  rating: number;
  cleanliness?: number | null;
  location?: number | null;
  value?: number | null;
  facilities?: number | null;
  service?: number | null;
  comment: string | null;
  ownerReply: string | null;
  ownerRepliedAt: string | null;
  isHidden: boolean;
  hiddenReason?: string | null;
  createdAt: string;
}

export interface AdminReviewItem extends ReviewItem {
  propertyName: string;
  propertyRef: string;
}

export interface GoogleReviewItem {
  authorName: string;
  rating: number;
  text: string;
  relativeTimeDescription: string;
  publishTime?: string | null;
}

export interface GoogleReviewsResponse {
  enabled: boolean;
  hasLiveStats: boolean;
  placeId: string | null;
  googleMapsUrl: string | null;
  rating: number | null;
  totalReviews: number;
  reviews: GoogleReviewItem[];
  attribution: string;
}

export interface PropertyReviewsResponse {
  items: ReviewItem[];
  total?: number;
  page?: number;
  limit?: number;
  reviewSummary?: ReviewSummary;
}

export interface WishlistItem {
  propertyId: string;
  createdAt: string;
  property: {
    id: string;
    referenceCode: string;
    name: string;
    cityName: string;
    areaName: string;
    verified: boolean;
    coverPhotoUrl: string | null;
  };
}

export interface RecentlyViewedItem {
  propertyId: string;
  viewedAt: string;
  property: {
    id: string;
    referenceCode: string;
    name: string;
    cityName: string;
    areaName: string;
    verified: boolean;
    coverPhotoUrl: string | null;
  };
}

export interface AdminCollectionItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  isActive: boolean;
  sortOrder: number;
  propertyIds: string[];
}

export interface PropertyNoteResponse {
  propertyId: string;
  note: string;
  updatedAt: string | null;
}
