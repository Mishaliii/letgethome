import type {
  GroupedAmenitiesSection,
  PropertySummaryResponse,
  PropertyType,
  ReviewSubScores,
  ReviewSummary,
  StayAmenityItem,
} from '@letgethome/types';

export interface RawReviewScoreRow {
  rating: number;
  cleanliness?: number | null;
  location?: number | null;
  value?: number | null;
  facilities?: number | null;
  service?: number | null;
}

export interface SummarizableProperty {
  id: string;
  referenceCode: string;
  name: string;
  type: string;
  description?: string | null;
  verified: boolean;
  starClass?: number | null;
  starClassConfirmed?: boolean;
  bedrooms?: number;
  bathrooms?: number;
  areaSqft?: number;
  city: { name: string };
  area: { name: string };
  photos: Array<{ url: string }>;
  amenities?: Array<{ amenity: { code: string; label: string; icon: string; category?: string } }>;
  rooms: Array<{
    maxGuests?: number;
    ratePlans: Array<{ type: string; pricePaise: number }>;
  }>;
  reviews: RawReviewScoreRow[];
}

export function getRatingLabel(avg: number): string {
  if (avg >= 4.5) return 'Exceptional';
  if (avg >= 4.0) return 'Very good';
  if (avg >= 3.5) return 'Good';
  if (avg >= 3.0) return 'Pleasant';
  return 'Rated';
}

function avgField(rows: RawReviewScoreRow[], key: keyof ReviewSubScores): number | null {
  const vals = rows.map((r) => r[key]).filter((v): v is number => typeof v === 'number');
  if (vals.length === 0) return null;
  return Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10;
}

export function buildReviewSummary(rows: RawReviewScoreRow[], includeSubScores = false): ReviewSummary | undefined {
  const count = rows.length;
  if (count === 0) return undefined;
  const averageRating = Math.round((rows.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10;
  const summary: ReviewSummary = {
    averageRating,
    count,
    label: getRatingLabel(averageRating),
  };
  if (includeSubScores) {
    const subScores: ReviewSubScores = {
      cleanliness: avgField(rows, 'cleanliness'),
      location: avgField(rows, 'location'),
      value: avgField(rows, 'value'),
      facilities: avgField(rows, 'facilities'),
      service: avgField(rows, 'service'),
    };
    if (Object.values(subScores).some((v) => v !== null)) {
      summary.subScores = subScores;
    }
  }
  return summary;
}

export function summarizeProperty(p: SummarizableProperty): PropertySummaryResponse {
  const hourly = p.rooms.flatMap((r) => r.ratePlans.filter((rp) => rp.type === 'HOURLY').map((rp) => rp.pricePaise));
  const daily = p.rooms.flatMap((r) => r.ratePlans.filter((rp) => rp.type === 'DAILY').map((rp) => rp.pricePaise));
  const minHourlyPaise = hourly.length > 0 ? Math.min(...hourly) : null;
  const minDailyPaise = daily.length > 0 ? Math.min(...daily) : null;
  const reviewSummary = buildReviewSummary(p.reviews);
  const allAmenities: StayAmenityItem[] = (p.amenities ?? []).map((a) => ({
    code: a.amenity.code,
    label: a.amenity.label,
    icon: a.amenity.icon,
    category: a.amenity.category ?? 'Services and conveniences',
  }));
  const maxGuests = p.rooms.reduce((m, r) => Math.max(m, r.maxGuests ?? 2), 2);
  const rawDesc = (p.description ?? '').trim();
  const shortDescription = rawDesc.length > 165 ? `${rawDesc.slice(0, 162).trim()}...` : rawDesc;

  return {
    id: p.id,
    referenceCode: p.referenceCode,
    name: p.name,
    type: p.type as PropertyType,
    cityName: p.city.name,
    areaName: p.area.name,
    verified: p.verified,
    starClass: p.starClassConfirmed && typeof p.starClass === 'number' ? p.starClass : null,
    bedrooms: p.bedrooms ?? 1,
    bathrooms: p.bathrooms ?? 1,
    areaSqft: p.areaSqft ?? 450,
    maxGuests,
    shortDescription,
    topAmenities: allAmenities.slice(0, 5),
    amenitiesCount: allAmenities.length,
    hasHourly: minHourlyPaise !== null,
    hasDaily: minDailyPaise !== null,
    coverPhotoUrl: p.photos[0]?.url ?? null,
    minHourlyPaise,
    minDailyPaise,
    ...(reviewSummary ? { reviewSummary } : {}),
  };
}

export function groupAmenitiesByCategory(items: StayAmenityItem[]): GroupedAmenitiesSection[] {
  const groups = new Map<string, StayAmenityItem[]>();
  for (const item of items) {
    const list = groups.get(item.category) ?? [];
    list.push(item);
    groups.set(item.category, list);
  }
  return Array.from(groups.entries()).map(([category, list]) => ({ category, items: list }));
}
