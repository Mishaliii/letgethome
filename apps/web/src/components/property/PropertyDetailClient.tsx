'use client';

import type { PropertyReviewsResponse, PropertySummaryResponse } from '@letgethome/types';
import { MapPin, Star } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchPropertyDetail,
  fetchPropertyReviews,
  fetchSimilarStays,
  type PropertyDetailResponse,
} from '../../lib/api-client';
import { DemoImage } from '../shared/DemoImage';
import { SaveStayButton } from '../shared/SaveStayButton';
import { PhotoGallery } from './PhotoGallery';
import { StickyQuoteCard } from './StickyQuoteCard';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export function PropertyDetailClient({ propertyId }: { propertyId: string }) {
  const [property, setProperty] = useState<PropertyDetailResponse | null>(null);
  const [reviews, setReviews] = useState<PropertyReviewsResponse | null>(null);
  const [similar, setSimilar] = useState<PropertySummaryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProperty = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const prop = await fetchPropertyDetail(propertyId);
      setProperty(prop);
      const [revRes, simRes] = await Promise.allSettled([
        fetchPropertyReviews(propertyId),
        fetchSimilarStays(propertyId),
      ]);
      if (revRes.status === 'fulfilled') setReviews(revRes.value);
      if (simRes.status === 'fulfilled') setSimilar(simRes.value);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load property details.');
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    void loadProperty();
  }, [loadProperty]);

  if (loading) {
    return <div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading stay details...</div>;
  }

  if (error || !property) {
    return (
      <div className="lgh-container py-12">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700" role="alert">
          <span>{error || 'Property not found.'}</span>
          <button
            type="button"
            onClick={() => void loadProperty()}
            className="min-h-[40px] rounded-lg bg-red-700 px-4 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="lgh-container py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-xs font-bold uppercase text-[var(--color-brand-orange)]">
              {property.type}
            </span>
            {property.verified && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-card-border)] bg-white px-2.5 py-0.5 text-xs font-semibold">
                <img src="/brand/badge.png" alt="Verified property" className="h-4 w-4 object-contain" />
                Verified
              </span>
            )}
            {property.reviewSummary && property.reviewSummary.count > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-ink)]">
                <Star className="h-3.5 w-3.5 fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]" aria-hidden="true" />
                {property.reviewSummary.averageRating} ({property.reviewSummary.count} reviews)
              </span>
            )}
          </div>
          <h1 className="mt-2 text-3xl font-extrabold text-[var(--color-ink)]">{property.name}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--color-ink-muted)]">
            <MapPin className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>{property.addressLine} — {property.area.name}, {property.city.name}</span>
          </p>
        </div>
        <SaveStayButton propertyId={property.id} />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <PhotoGallery photos={property.photos} propertyName={property.name} />

          <section className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Key facts</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              {property.description || `${property.name} in ${property.area.name}, ${property.city.name}.`}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg bg-white p-3">
                <p className="text-xs text-[var(--color-ink-muted)]">Property type</p>
                <p className="font-bold">{property.type}</p>
              </div>
              <div className="rounded-lg bg-white p-3">
                <p className="text-xs text-[var(--color-ink-muted)]">Check-in / Check-out</p>
                <p className="font-bold">
                  {property.checkinTime ?? '12:00'} / {property.checkoutTime ?? '11:00'}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3">
                <p className="text-xs text-[var(--color-ink-muted)]">Max guests / room</p>
                <p className="font-bold">{Math.max(...property.rooms.map((r) => r.maxGuests), 1)}</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Amenities</h2>
            {property.amenities.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">Amenity details will be listed by the host soon.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {property.amenities.map((a) => (
                  <span
                    key={a.amenity.id}
                    className="rounded-full border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-3.5 py-1.5 text-xs font-medium"
                  >
                    {a.amenity.label}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Rooms &amp; rates</h2>
            <div className="mt-3 space-y-3">
              {property.rooms.map((room) => (
                <div key={room.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-[var(--color-ink)]">
                      {room.name} — {room.roomType}
                    </h3>
                    <span className="text-xs text-[var(--color-ink-muted)]">Up to {room.maxGuests} guests</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {room.ratePlans.map((rp) => (
                      <span
                        key={rp.id}
                        className="rounded-lg bg-[var(--color-cream-page)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)]"
                      >
                        {rp.type === 'HOURLY' ? `${rp.slotHours ?? 3} hrs` : 'Daily'}: ₹{Math.round(rp.pricePaise / 100)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Location</h2>
              <span className="text-xs font-semibold text-[var(--color-ink-muted)]">Interactive map coming later</span>
            </div>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{property.addressLine}</p>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Coordinates: {property.lat.toFixed(4)}, {property.lng.toFixed(4)}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Guest reviews</h2>
            {!reviews || reviews.items.length === 0 ? (
              <p className="mt-2 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4 text-sm text-[var(--color-ink-muted)]">
                No guest reviews yet for this stay.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {reviews.items.map((rev) => (
                  <div key={rev.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--color-ink)]">{rev.guestName}</span>
                      <span className="font-semibold text-[var(--color-brand-orange)]">{rev.rating} / 5</span>
                    </div>
                    {rev.comment && <p className="mt-1.5 text-sm text-[var(--color-ink-muted)]">{rev.comment}</p>}
                    {rev.ownerReply && (
                      <p className="mt-2 rounded bg-[var(--color-cream-page)] p-2.5 text-xs text-[var(--color-ink)]">
                        Owner reply: {rev.ownerReply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-offer-fill)] p-5">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              Policies{SHOW_TODO ? ' (TODO-confirm)' : ''}
            </h2>
            {property.houseRules && (
              <p className="mt-2 text-sm text-[var(--color-ink)]">{property.houseRules}</p>
            )}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--color-ink-muted)]">
              <li>
                Daily check-in {property.checkinTime ?? '12:00'} / check-out {property.checkoutTime ?? '11:00'}.
              </li>
              <li>Unpaid holds expire automatically after the booking hold window.</li>
              <li>Cancellation &amp; cleaning buffer follow property booking terms.</li>
            </ul>
          </section>

          {similar.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Similar stays nearby</h2>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {similar.map((s) => (
                  <Link
                    key={s.id}
                    href={`/stays/${s.id}`}
                    className="overflow-hidden rounded-[10px] border border-[var(--color-card-border)] bg-white hover:shadow-md"
                  >
                    <div className="relative h-32 bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8]">
                      <DemoImage src={s.coverPhotoUrl} alt={s.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-3">
                      <p className="font-bold text-[var(--color-ink)]">{s.name}</p>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        {s.areaName}, {s.cityName}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="lg:col-span-1">
          <StickyQuoteCard property={property} />
        </div>
      </div>
    </div>
  );
}
