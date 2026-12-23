'use client';

import { Hospital, Landmark, MapPin, Plane, Train } from 'lucide-react';
import type { PropertyDetailResponse } from '../../lib/api-client';
import { LeafletPropertyMap } from './LeafletPropertyMap';

interface LocationSectionProps {
  property: PropertyDetailResponse;
}

const GROUP_CONFIG = [
  { key: 'transport', label: 'Nearest transport', Icon: Train },
  { key: 'airport', label: 'Airport', Icon: Plane },
  { key: 'hospital', label: 'Hospital', Icon: Hospital },
  { key: 'landmark', label: 'Popular & nearby landmarks', Icon: Landmark },
] as const;

export function LocationSection({ property }: LocationSectionProps) {
  const byType = new Map<string, typeof property.nearbyPlaces>();
  for (const place of property.nearbyPlaces) {
    const t = place.type.toLowerCase();
    const list = byType.get(t) ?? [];
    list.push(place);
    byType.set(t, list);
  }

  return (
    <section id="location" className="scroll-mt-36 space-y-4 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Location</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--color-ink-muted)]">
            <MapPin className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>
              {property.addressLine} — {property.area.name}, {property.city.name}
            </span>
          </p>
        </div>
        {property.nearbyPlaces.length > 0 && (
          <span className="text-[11px] font-medium text-[var(--color-ink-muted)]">
            Note: straight-line distances
          </span>
        )}
      </div>

      <LeafletPropertyMap
        lat={property.lat}
        lng={property.lng}
        name={property.name}
        addressLine={`${property.addressLine}, ${property.area.name}, ${property.city.name}`}
      />

      {property.nearbyPlaces.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {GROUP_CONFIG.map(({ key, label, Icon }) => {
            const items = byType.get(key) ?? [];
            if (items.length === 0) return null;
            return (
              <div key={key} className="rounded-xl border border-[var(--color-card-border)] bg-white p-3.5">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase text-[var(--color-ink)]">
                  <Icon className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                  <span>{label}</span>
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {items.map((place) => (
                    <li key={place.id} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--color-ink)]">{place.name}</span>
                      <span className="shrink-0 font-semibold text-[var(--color-ink-muted)]">
                        {place.distanceKm.toFixed(1)} km
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
