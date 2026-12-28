'use client';

import { Bath, BedDouble, Maximize2, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PropertyDetailResponse } from '../../lib/api-client';
import { AmenityIcon } from '../shared/AmenityIcon';
import { CompactStayCard } from '../shared/CompactStayCard';
import { FullAmenitiesSection } from './FullAmenitiesSection';

interface SpacesAndFacilitiesSectionProps {
  property: PropertyDetailResponse;
  mode: 'facilities' | 'about';
}

export function SpacesAndFacilitiesSection({ property, mode }: SpacesAndFacilitiesSectionProps) {
  const [allOpen, setAllOpen] = useState(false);
  const [aboutExpanded, setAboutExpanded] = useState(false);

  const topAmenities = property.amenities.slice(0, 8);
  const aboutText = (property.about || property.description || '').trim();
  const isLongAbout = aboutText.length > 260;

  useEffect(() => {
    if (!allOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setAllOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allOpen]);

  if (mode === 'facilities') {
    return (
      <div className="space-y-5">
        {topAmenities.length > 0 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--color-ink)]">Top highlights</h3>
              {property.amenities.length > 8 && (
                <button
                  type="button"
                  onClick={() => setAllOpen(true)}
                  className="text-xs font-bold text-[var(--color-brand-orange)] hover:underline"
                >
                  See all {property.amenities.length} facilities
                </button>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {topAmenities.map((a) => (
                <div key={a.amenity.id} className="flex items-center gap-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs font-medium text-[var(--color-ink)]">
                  <AmenityIcon code={a.amenity.code} icon={a.amenity.icon} label={a.amenity.label} className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" />
                  <span>{a.amenity.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <FullAmenitiesSection property={property} />

        {allOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="All property facilities"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          >
            <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-[var(--color-divider)] pb-3">
                <h3 className="text-lg font-bold text-[var(--color-ink)]">All amenities &amp; facilities</h3>
                <button
                  type="button"
                  onClick={() => setAllOpen(false)}
                  aria-label="Close facilities dialog"
                  className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-cream-page)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {property.groupedAmenities.map((group) => (
                  <div key={group.category} className="rounded-xl bg-[var(--color-cream-page)] p-3.5">
                    <p className="text-xs font-bold uppercase text-[var(--color-ink)]">{group.category}</p>
                    <ul className="mt-2 space-y-1.5">
                      {group.items.map((item) => (
                        <li key={item.code} className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
                          <AmenityIcon code={item.code} icon={item.icon} label={item.label} className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-orange)]" />
                          <span>{item.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {aboutText.length > 0 && (
        <div>
          <p className="text-sm leading-relaxed text-[var(--color-ink-muted)]">
            {isLongAbout && !aboutExpanded ? `${aboutText.slice(0, 255).trim()}...` : aboutText}
          </p>
          {isLongAbout && (
            <button
              type="button"
              onClick={() => setAboutExpanded((v) => !v)}
              className="mt-2 text-xs font-bold text-[var(--color-brand-orange)] hover:underline"
            >
              {aboutExpanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
      )}

      {property.rooms.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-[var(--color-ink)]">Space &amp; rooms</h3>
          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {property.rooms.map((room) => (
              <div key={room.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-3.5 text-xs">
                <p className="font-bold text-[var(--color-ink)]">{room.name}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[var(--color-ink-muted)]">
                  <BedDouble className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                  <span>{room.bedSummary || room.roomType}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-medium text-[var(--color-ink)]">
                  <span className="inline-flex items-center gap-1">
                    <Bath className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                    {room.bathroomCount} bath
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                    Up to {room.maxGuests}
                  </span>
                  {room.sizeSqm && (
                    <span className="inline-flex items-center gap-1">
                      <Maximize2 className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                      {room.sizeSqm} sqm
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        {property.yearOpened !== null && (
          <div className="rounded-xl bg-white p-3">
            <p className="text-[var(--color-ink-muted)]">Year opened</p>
            <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.yearOpened}</p>
          </div>
        )}
        {property.totalRooms !== null && (
          <div className="rounded-xl bg-white p-3">
            <p className="text-[var(--color-ink-muted)]">Total rooms</p>
            <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.totalRooms}</p>
          </div>
        )}
        <div className="rounded-xl bg-white p-3">
          <p className="text-[var(--color-ink-muted)]">Property size</p>
          <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.areaSqft} sq ft</p>
        </div>
        {property.languagesSpoken.length > 0 && (
          <div className="rounded-xl bg-white p-3">
            <p className="text-[var(--color-ink-muted)]">Languages spoken</p>
            <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.languagesSpoken.join(', ')}</p>
          </div>
        )}
      </div>

      {property.otherOwnerProperties.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-[var(--color-ink)]">
            Other properties from {property.hostCard.ownerName}
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {property.otherOwnerProperties.map((item) => (
              <CompactStayCard key={item.id} stay={item} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
