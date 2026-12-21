export interface ReviewSummary {
  averageRating: number;
  count: number;
}

export interface ReviewItem {
  id: string;
  bookingId: string;
  propertyId: string;
  guestName: string;
  rating: number;
  comment: string | null;
  ownerReply: string | null;
  ownerRepliedAt: string | null;
  isHidden: boolean;
  createdAt: string;
}

export interface PropertyReviewsResponse {
  items: ReviewItem[];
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
