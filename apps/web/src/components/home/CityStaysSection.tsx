import type { PropertySummaryResponse } from '@letgethome/types';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { CITY_TILES } from '../../config/home-placeholders';
import { CompactStayCard } from '../shared/CompactStayCard';

interface CityStaysSectionProps {
  stays: PropertySummaryResponse[];
  loading: boolean;
}

export function CityStaysSection({ stays, loading }: CityStaysSectionProps) {
  if (loading || stays.length === 0) return null;

  return (
    <div className="space-y-8 py-4">
      {CITY_TILES.map((city) => {
        const cityStays = stays
          .filter((s) => s.cityName.toLowerCase() === city.name.toLowerCase())
          .slice(0, 3);
        if (cityStays.length === 0) return null;

        return (
          <section key={city.slug} id={`city-${city.slug}`} className="lgh-container">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-2xl font-bold text-[var(--color-ink)]">Stays in {city.name}</h2>
              <Link
                href={`/stays?q=${encodeURIComponent(city.name)}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--color-brand-orange)] px-3.5 text-xs font-bold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
              >
                <span>View more</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="lgh-fade-in grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {cityStays.map((stay, idx) => (
                <div key={stay.id} className={idx === 2 ? 'hidden sm:block' : ''}>
                  <CompactStayCard stay={stay} prefetchOnView={idx < 2} />
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
