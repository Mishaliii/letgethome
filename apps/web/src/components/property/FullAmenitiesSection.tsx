'use client';

import type { PropertyDetailResponse } from '../../lib/api-client';
import { AmenityIcon } from '../shared/AmenityIcon';

interface FullAmenitiesSectionProps {
  property: PropertyDetailResponse;
}

export function FullAmenitiesSection({ property }: FullAmenitiesSectionProps) {
  if (property.groupedAmenities.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-bold text-[var(--color-ink)]">All grouped amenities</h3>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {property.groupedAmenities.map((group) => (
          <div key={group.category} className="rounded-xl bg-[var(--color-cream-page)] p-3.5">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink)]">{group.category}</h4>
            <ul className="mt-2.5 space-y-1.5">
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
  );
}
