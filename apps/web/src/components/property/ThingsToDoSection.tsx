'use client';

import { Car, Compass, Plane } from 'lucide-react';
import { getCuratedThingsForCity, JOURNEY_OPTIONS } from '../../config/detail-things-to-do';
import type { PropertyDetailResponse } from '../../lib/api-client';
import { useSupport } from '../support/SupportContext';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

interface ThingsToDoSectionProps {
  property: PropertyDetailResponse;
}

export function ThingsToDoSection({ property }: ThingsToDoSectionProps) {
  const { openCallbackModal } = useSupport();
  const activities = getCuratedThingsForCity(property.city.slug);

  if (activities.length === 0) return null;

  return (
    <section id="things-to-do" className="scroll-mt-36 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[var(--color-ink)]">
            Things to do near the stay{SHOW_TODO ? ' (TODO-confirm)' : ''}
          </h2>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Curated ideas around {property.area.name} &amp; {property.city.name}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {activities.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-xl border border-[var(--color-card-border)] bg-white p-3.5"
          >
            <div>
              <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase text-[var(--color-brand-orange)]">
                <span className="inline-flex items-center gap-1">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.category}
                </span>
                <span className="text-[var(--color-ink-muted)]">{item.duration}</span>
              </div>
              <h3 className="mt-2 text-xs font-bold leading-snug text-[var(--color-ink)]">{item.title}</h3>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--color-ink-muted)]">{item.summary}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
        <h3 className="text-base font-bold text-[var(--color-ink)]">
          Plan your journey{SHOW_TODO ? ' (TODO-confirm)' : ''}
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {JOURNEY_OPTIONS.map((opt) => (
            <div
              key={opt.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-white p-4"
            >
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-[var(--color-cream-chip)] p-2.5 text-[var(--color-brand-orange)]">
                  {opt.id === 'airport-transfer' ? (
                    <Plane className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Car className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-[var(--color-ink)]">{opt.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">{opt.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  openCallbackModal({
                    source: 'FOOTER',
                    topic: `${opt.topicPrefix} for ${property.name} (${property.area.name}, ${property.city.name})`,
                    city: property.city.name,
                  })
                }
                className="min-h-[38px] shrink-0 rounded-lg border border-[var(--color-brand-orange)] px-3 text-xs font-bold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
              >
                Enquire
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
