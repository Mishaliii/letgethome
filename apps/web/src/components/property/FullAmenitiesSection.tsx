'use client';

import { Check } from 'lucide-react';
import type { PropertyDetailResponse } from '../../lib/api-client';

interface FullAmenitiesSectionProps {
  property: PropertyDetailResponse;
}

export function FullAmenitiesSection({ property }: FullAmenitiesSectionProps) {
  if (property.groupedAmenities.length === 0) return null;

  return (
    <section className="rounded-2xl border border-[var(--color-card-border)] bg-white p-5">
      <h2 className="text-lg font-bold text-[var(--color-ink)]">Amenities &amp; facilities</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {property.groupedAmenities.map((group) => (
          <div key={group.category} className="rounded-xl bg-[var(--color-cream-page)] p-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink)]">{group.category}</h3>
            <ul className="mt-2.5 space-y-1.5">
              {group.items.map((item) => (
                <li key={item.code} className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
