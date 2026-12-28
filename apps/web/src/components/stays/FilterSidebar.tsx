'use client';

import type { CatalogMetaResponse } from '@letgethome/types';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';

interface FilterSidebarProps {
  propertyType: string;
  verifiedOnly: boolean;
  starClass: string;
  minRating: string;
  minBedrooms: string;
  minPriceRupees: string;
  maxPriceRupees: string;
  selectedAmenities: string[];
  amenityCatalog?: CatalogMetaResponse['amenities'];
  sticky?: boolean;
  onChange: (patch: {
    propertyType?: string;
    verifiedOnly?: boolean;
    starClass?: string;
    minRating?: string;
    minBedrooms?: string;
    minPriceRupees?: string;
    maxPriceRupees?: string;
    amenities?: string[];
  }) => void;
  onClearAll: () => void;
}

const PROPERTY_TYPES = [
  { value: '', label: 'All types' },
  { value: 'HOTEL', label: 'Hotel' },
  { value: 'VILLA', label: 'Villa' },
  { value: 'HOMESTAY', label: 'Homestay' },
  { value: 'APARTMENT', label: 'Apartment' },
  { value: 'RESORT', label: 'Resort' },
];

const FALLBACK_AMENITIES = [
  { id: '1', code: 'wifi', label: 'High-speed Wi-Fi', icon: 'wifi', category: 'Internet' },
  { id: '2', code: 'ac', label: 'Air conditioning', icon: 'wind', category: 'In the room' },
  { id: '3', code: 'parking', label: 'Free parking', icon: 'car', category: 'Getting around' },
  { id: '4', code: 'pool', label: 'Swimming pool', icon: 'waves', category: 'Things to do and relax' },
];

export function FilterSidebar({
  propertyType,
  verifiedOnly,
  starClass,
  minRating,
  minBedrooms,
  minPriceRupees,
  maxPriceRupees,
  selectedAmenities,
  amenityCatalog,
  sticky = true,
  onChange,
  onClearAll,
}: FilterSidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Internet: true,
    'In the room': true,
  });
  const [localAmenities, setLocalAmenities] = useState<string[]>(selectedAmenities);

  const selectedKey = selectedAmenities.join(',');
  useEffect(() => {
    setLocalAmenities(selectedAmenities);
  }, [selectedKey]);

  const amenities = amenityCatalog && amenityCatalog.length > 0 ? amenityCatalog : FALLBACK_AMENITIES;
  const grouped = new Map<string, typeof amenities>();
  for (const a of amenities) {
    const cat = a.category || 'Services and conveniences';
    const arr = grouped.get(cat) ?? [];
    arr.push(a);
    grouped.set(cat, arr);
  }

  function toggleAmenity(code: string) {
    const next = localAmenities.includes(code)
      ? localAmenities.filter((c) => c !== code)
      : [...localAmenities, code];
    setLocalAmenities(next);
    onChange({ amenities: next });
  }

  return (
    <aside
      data-testid={sticky ? 'stays-filter-sidebar' : 'stays-filter-drawer-body'}
      className={`rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5 ${
        sticky ? 'lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto overscroll-y-contain' : ''
      }`}
    >
      <div className="flex items-center justify-between border-b border-[var(--color-divider)] pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--color-ink)]">Filters</h2>
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs font-semibold text-[var(--color-brand-orange)] hover:underline"
        >
          Clear all
        </button>
      </div>

      <div className="mt-4 space-y-4">
        <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--color-ink)]">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => onChange({ verifiedOnly: e.target.checked })}
            className="h-4 w-4 accent-[var(--color-brand-orange)]"
          />
          <span>Verified properties only</span>
        </label>

        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">Price range (INR)</p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              value={minPriceRupees}
              onChange={(e) => onChange({ minPriceRupees: e.target.value })}
              placeholder="Min ₹"
              aria-label="Minimum price in rupees"
              className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
            />
            <input
              type="number"
              min={0}
              value={maxPriceRupees}
              onChange={(e) => onChange({ maxPriceRupees: e.target.value })}
              placeholder="Max ₹"
              aria-label="Maximum price in rupees"
              className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-property-type" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Property type
          </label>
          <select
            id="filter-property-type"
            value={propertyType}
            onChange={(e) => onChange({ propertyType: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
          >
            {PROPERTY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
          <div>
            <label htmlFor="filter-star-class" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
              Star class
            </label>
            <select
              id="filter-star-class"
              value={starClass}
              onChange={(e) => onChange({ starClass: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
            >
              <option value="">Any stars</option>
              <option value="5">5 stars</option>
              <option value="4">4 stars</option>
              <option value="3">3 stars</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-min-rating" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
              Guest rating
            </label>
            <select
              id="filter-min-rating"
              value={minRating}
              onChange={(e) => onChange({ minRating: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
            >
              <option value="">Any rating</option>
              <option value="4.5">4.5+ Exceptional</option>
              <option value="4">4.0+ Very good</option>
              <option value="3.5">3.5+ Good</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-bedrooms" className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
              Bedrooms
            </label>
            <select
              id="filter-bedrooms"
              value={minBedrooms}
              onChange={(e) => onChange({ minBedrooms: e.target.value })}
              className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
            >
              <option value="">Any bedrooms</option>
              <option value="1">1+ bedrooms</option>
              <option value="2">2+ bedrooms</option>
              <option value="3">3+ bedrooms</option>
            </select>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Amenities
          </p>
          <div className="space-y-2">
            {Array.from(grouped.entries()).map(([category, items]) => {
              const isOpen = openGroups[category] ?? false;
              return (
                <div key={category} className="rounded-lg border border-[var(--color-card-border)] bg-white px-3 py-2">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroups((prev) => ({ ...prev, [category]: !isOpen }))}
                    className="flex w-full items-center justify-between text-left text-xs font-bold text-[var(--color-ink)]"
                  >
                    <span>{category}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  <div className="lgh-accordion-panel" data-open={isOpen ? 'true' : 'false'}>
                    <div className="lgh-accordion-inner space-y-1 pt-2">
                      {items.map((a) => (
                        <label key={a.code} className="flex min-h-[32px] cursor-pointer items-center gap-2 text-xs text-[var(--color-ink)]">
                          <input
                            type="checkbox"
                            checked={localAmenities.includes(a.code)}
                            onChange={() => toggleAmenity(a.code)}
                            className="h-3.5 w-3.5 accent-[var(--color-brand-orange)]"
                          />
                          <span>{a.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
