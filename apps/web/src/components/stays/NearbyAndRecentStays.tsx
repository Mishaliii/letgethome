'use client';

import type { PropertySummaryResponse, SearchStayItem } from '@letgethome/types';
import { CompactStayCard } from '../shared/CompactStayCard';

export function NearbyAndRecentStays({
  nearby,
  recent,
}: {
  nearby: SearchStayItem[];
  recent: PropertySummaryResponse[];
}) {
  return (
    <>
      {recent.length > 0 && (
        <section className="mt-10 border-t border-[var(--color-divider)] pt-8">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Recently viewed</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {recent.slice(0, 3).map((item) => (
              <CompactStayCard key={item.id} stay={item} />
            ))}
          </div>
        </section>
      )}

      {nearby.length > 0 && (
        <section className="mt-10 border-t border-[var(--color-divider)] pt-8">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Stays nearby</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {nearby.map((n) => (
              <CompactStayCard key={n.id} stay={n} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
