import type {
  PropertyDetailBundleResponse,
  PropertySummaryResponse,
  ReviewItem,
} from '@letgethome/types';
import { formatPublicPropertyDetail } from './property-detail.mapper.js';
import { summarizeProperty, type SummarizableProperty } from './property-summary.mapper.js';

export interface BundleReviewRow {
  id: string;
  bookingId: string;
  propertyId: string;
  guestType: string | null;
  title: string | null;
  rating: number;
  cleanliness: number | null;
  location: number | null;
  value: number | null;
  facilities: number | null;
  service: number | null;
  comment: string | null;
  ownerReply: string | null;
  ownerRepliedAt: Date | null;
  isHidden: boolean;
  hiddenReason: string | null;
  createdAt: Date;
  guest: { name: string };
  booking?: { bookingType: string; startAt: Date; endAt: Date; room: { roomType: string } } | null;
}

function formatStayLength(booking?: BundleReviewRow['booking']): string | null {
  if (!booking) return null;
  const diffHours = Math.max(1, Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / 3_600_000));
  if (booking.bookingType === 'HOURLY') return `${diffHours} hrs`;
  const nights = Math.max(1, Math.round(diffHours / 24));
  return `${nights} ${nights === 1 ? 'night' : 'nights'}`;
}

export function formatBundleReview(row: BundleReviewRow): ReviewItem {
  const firstName = row.guest.name.trim().split(/\s+/)[0] || 'Guest';
  return {
    id: row.id,
    bookingId: row.bookingId,
    propertyId: row.propertyId,
    guestName: row.guest.name,
    guestFirstName: firstName,
    roomType: row.booking?.room.roomType ?? null,
    lengthOfStay: formatStayLength(row.booking),
    title: row.title,
    guestType: row.guestType,
    rating: row.rating,
    cleanliness: row.cleanliness,
    location: row.location,
    value: row.value,
    facilities: row.facilities,
    service: row.service,
    comment: row.comment,
    ownerReply: row.ownerReply,
    ownerRepliedAt: row.ownerRepliedAt ? row.ownerRepliedAt.toISOString() : null,
    isHidden: row.isHidden,
    hiddenReason: row.hiddenReason,
    createdAt: row.createdAt.toISOString(),
  };
}

export function rankSimilarCandidates(
  targetAreaId: string,
  targetRooms: Array<{ ratePlans: Array<{ pricePaise: number }> }>,
  candidates: SummarizableProperty[],
): PropertySummaryResponse[] {
  const targetPrices = targetRooms.flatMap((r) => r.ratePlans.map((rp) => rp.pricePaise));
  const basePrice = targetPrices.length ? Math.min(...targetPrices) : 0;

  return candidates
    .map((c) => {
      const summary = summarizeProperty(c);
      const candPrice = summary.minHourlyPaise ?? summary.minDailyPaise ?? 0;
      const priceRatio = basePrice > 0 && candPrice > 0 ? Math.abs(candPrice - basePrice) / basePrice : 0;
      const sameArea = (c as { areaId?: string }).areaId === targetAreaId ? 0 : 1;
      return { summary, sameArea, priceRatio };
    })
    .filter((x) => basePrice === 0 || x.priceRatio <= 0.4)
    .sort((a, b) => a.sameArea - b.sameArea || a.priceRatio - b.priceRatio)
    .slice(0, 4)
    .map((s) => s.summary);
}

export function assemblePropertyBundle(
  property: Parameters<typeof formatPublicPropertyDetail>[0] & {
    areaId: string;
    rooms: Array<{ ratePlans: Array<{ pricePaise: number }> }>;
  },
  ownerReviewCount: number,
  siblingRows: SummarizableProperty[],
  extras: { reviewRows: BundleReviewRow[]; totalReviews: number; similarCandidates: SummarizableProperty[] },
): PropertyDetailBundleResponse {
  const otherOwnerProperties = siblingRows.map(summarizeProperty);
  const detail = formatPublicPropertyDetail(property, ownerReviewCount, otherOwnerProperties);
  const similar = rankSimilarCandidates(property.areaId, property.rooms, extras.similarCandidates);

  return {
    property: detail as PropertyDetailBundleResponse['property'],
    reviews: {
      items: extras.reviewRows.map(formatBundleReview),
      total: extras.totalReviews,
      page: 1,
      limit: 4,
      ...(detail.reviewSummary ? { reviewSummary: detail.reviewSummary } : {}),
    },
    similar,
  };
}
