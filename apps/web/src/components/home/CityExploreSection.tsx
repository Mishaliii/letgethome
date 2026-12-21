'use client';

import { useState } from 'react';
import { CITY_TILES, EXPLORE_TABS } from '../../config/home-placeholders';
import { DemoImage } from '../shared/DemoImage';

interface CityExploreProps {
  onSelectCity: (citySlug: string) => void;
}

export function CityExploreSection({ onSelectCity }: CityExploreProps) {
  const [activeTab, setActiveTab] = useState<string>(EXPLORE_TABS[0].id);
  const currentTab = EXPLORE_TABS.find((t) => t.id === activeTab) ?? EXPLORE_TABS[0];

  return (
    <>
      <section className="lgh-container py-6">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl bg-gradient-to-br from-[#6E5C49] to-[#4A3D30] text-white md:grid-cols-3">
          <div className="relative flex min-h-[200px] items-end p-6 md:col-span-2 md:p-10">
            <div className="pointer-events-none absolute inset-0">
              <DemoImage src="/demo/city-kochi.webp" alt="Kochi Backwaters & Marine Drive" sizes="(max-width: 768px) 100vw, 66vw" className="object-cover opacity-65" />
            </div>
            <p className="relative z-10 text-xs uppercase tracking-wider text-white/90">
              Kochi Backwaters &amp; Marine Drive
            </p>
          </div>
          <div className="bg-[var(--color-cream-band)] p-6 text-[var(--color-ink)] md:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-brand-orange)]">Kochi</p>
            <h2 className="mt-1 text-xl font-bold">A short break, close to the water</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              Browse stays near Marine Drive and Fort Kochi. Book for a few hours or for the night.
            </p>
            <button
              type="button"
              onClick={() => onSelectCity('kochi')}
              className="mt-4 min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white"
            >
              Explore Kochi stays
            </button>
          </div>
        </div>
      </section>

      <section id="explore" className="my-6 bg-[var(--color-cream-band)] py-10">
        <div className="lgh-container">
          <h2 className="text-2xl font-bold text-[var(--color-ink)]">Explore stays by what you need</h2>

          <div className="mt-4 flex flex-wrap gap-2 border-b border-[var(--color-ink)]/10 pb-3" role="tablist">
            {EXPLORE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[var(--color-dark-panel)] text-white'
                    : 'bg-white/60 text-[var(--color-ink)] hover:bg-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
            <div className="flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-ink)]">
                  {currentTab.id === 'city' ? 'Browse by city' : currentTab.label}
                </h3>
                <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                  {currentTab.id === 'city'
                    ? 'Choose a city and see stays you can book for a few hours or a full night.'
                    : 'Filter stays across Kochi, Trivandrum, and Kollam.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCity('')}
                className="mt-4 w-fit min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
              >
                SEE ALL CITIES
              </button>
            </div>

            {currentTab.id === 'city' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-3">
                {CITY_TILES.map((city) => (
                  <button
                    key={city.slug}
                    type="button"
                    onClick={() => onSelectCity(city.slug)}
                    className={`relative flex min-h-[160px] items-end overflow-hidden rounded-xl bg-gradient-to-br ${city.gradient} p-5 text-left text-white shadow-xs transition-transform hover:-translate-y-0.5`}
                  >
                    <div className="pointer-events-none absolute inset-0">
                      <DemoImage src={city.imageUrl} alt={city.name} className="h-full w-full object-cover opacity-70" />
                    </div>
                    <span className="relative z-10 text-lg font-bold">{city.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center rounded-xl border border-[var(--color-card-border)] bg-white/80 p-6 text-sm text-[var(--color-ink-muted)] lg:col-span-3">
                No {currentTab.label.toLowerCase()} filter data is configured yet. Select By city or browse Featured stays above.
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
