import { Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import type { GoogleReviewItem, GoogleReviewsResponse } from '@letgethome/types';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { ReviewsRepository } from './reviews.repository.js';

export const GOOGLE_PLACES_CLIENT = Symbol('GOOGLE_PLACES_CLIENT');

export interface RawGooglePlaceDetails {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: Array<{
    rating?: number;
    text?: { text?: string };
    relativePublishTimeDescription?: string;
    publishTime?: string;
    authorAttribution?: { displayName?: string };
  }>;
}

export interface GooglePlacesClient {
  fetchPlaceDetails(placeId: string, apiKey: string): Promise<RawGooglePlaceDetails | null>;
}

export class FetchGooglePlacesClient implements GooglePlacesClient {
  async fetchPlaceDetails(placeId: string, apiKey: string): Promise<RawGooglePlaceDetails | null> {
    const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'rating,userRatingCount,reviews,googleMapsUri',
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) {
      throw new Error(`Places API responded with ${res.status}`);
    }
    return (await res.json()) as RawGooglePlaceDetails;
  }
}

const CACHE_TTL_MS = 10 * 60_000;
const MAX_CACHE_SIZE = 200;

@Injectable()
export class GoogleReviewsService {
  private readonly logger = new Logger(GoogleReviewsService.name);
  private readonly cache = new Map<string, { data: GoogleReviewsResponse; expiresAt: number }>();

  constructor(
    private readonly repo: ReviewsRepository,
    @Optional() @Inject(GOOGLE_PLACES_CLIENT) private readonly client: GooglePlacesClient = new FetchGooglePlacesClient(),
  ) {}

  clearCache(): void {
    this.cache.clear();
  }

  private buildDisabledResponse(): GoogleReviewsResponse {
    return {
      enabled: false,
      hasLiveStats: false,
      placeId: null,
      googleMapsUrl: null,
      rating: null,
      totalReviews: 0,
      reviews: [],
      attribution: 'Powered by Google',
    };
  }

  private buildLevelAResponse(placeId: string): GoogleReviewsResponse {
    return {
      enabled: true,
      hasLiveStats: false,
      placeId,
      googleMapsUrl: `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`,
      rating: null,
      totalReviews: 0,
      reviews: [],
      attribution: 'Powered by Google',
    };
  }

  async getForProperty(slugOrId: string): Promise<GoogleReviewsResponse> {
    const prop = await this.repo.findPropertyGooglePlace(slugOrId);
    if (!prop) throw new NotFoundException('Property not found');

    if (!prop.googlePlaceIdConfirmed || !prop.googlePlaceId) {
      return this.buildDisabledResponse();
    }

    const placeId = prop.googlePlaceId;
    const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!apiKey) {
      return this.buildLevelAResponse(placeId);
    }

    const cached = this.cache.get(placeId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    try {
      const raw = await this.client.fetchPlaceDetails(placeId, apiKey);
      if (!raw) return this.buildLevelAResponse(placeId);

      const reviews: GoogleReviewItem[] = (raw.reviews ?? []).slice(0, 5).map((r) => ({
        authorName: sanitizePlainText(r.authorAttribution?.displayName || 'Google user').slice(0, 80),
        rating: typeof r.rating === 'number' ? Math.min(5, Math.max(1, Math.round(r.rating))) : 5,
        text: sanitizePlainText(r.text?.text || '').slice(0, 500),
        relativeTimeDescription: sanitizePlainText(r.relativePublishTimeDescription || ''),
        publishTime: r.publishTime ?? null,
      }));

      const result: GoogleReviewsResponse = {
        enabled: true,
        hasLiveStats: typeof raw.rating === 'number' || reviews.length > 0,
        placeId,
        googleMapsUrl:
          raw.googleMapsUri || `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`,
        rating: typeof raw.rating === 'number' ? Number(raw.rating.toFixed(1)) : null,
        totalReviews: typeof raw.userRatingCount === 'number' ? raw.userRatingCount : reviews.length,
        reviews,
        attribution: 'Powered by Google',
      };

      if (this.cache.size >= MAX_CACHE_SIZE) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey) this.cache.delete(oldestKey);
      }
      this.cache.set(placeId, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
      return result;
    } catch (err) {
      this.logger.warn(`Google Places fetch failed silently for ${placeId}: ${err instanceof Error ? err.message : 'error'}`);
      return this.buildLevelAResponse(placeId);
    }
  }
}
