'use client';

interface FilterSidebarProps {
  propertyType: string;
  verifiedOnly: boolean;
  minPriceRupees: string;
  maxPriceRupees: string;
  selectedAmenities: string[];
  onChange: (patch: {
    propertyType?: string;
    verifiedOnly?: boolean;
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

const AMENITY_OPTIONS = [
  { code: 'wifi', label: 'Wi-Fi' },
  { code: 'ac', label: 'Air conditioning' },
  { code: 'parking', label: 'Parking' },
  { code: 'tv', label: 'TV' },
];

export function FilterSidebar({
  propertyType,
  verifiedOnly,
  minPriceRupees,
  maxPriceRupees,
  selectedAmenities,
  onChange,
  onClearAll,
}: FilterSidebarProps) {
  function toggleAmenity(code: string) {
    const next = selectedAmenities.includes(code)
      ? selectedAmenities.filter((c) => c !== code)
      : [...selectedAmenities, code];
    onChange({ amenities: next });
  }

  return (
    <aside className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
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

      <div className="mt-4 space-y-5">
        <div>
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--color-ink)]">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => onChange({ verifiedOnly: e.target.checked })}
              className="h-4 w-4 accent-[var(--color-brand-orange)]"
            />
            <span>Verified properties only</span>
          </label>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">Price range (INR)</p>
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
          <label htmlFor="filter-property-type" className="mb-2 block text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Property type
          </label>
          <select
            id="filter-property-type"
            value={propertyType}
            onChange={(e) => onChange({ propertyType: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-sm"
          >
            {PROPERTY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">Amenities</p>
          <div className="space-y-1.5">
            {AMENITY_OPTIONS.map((a) => (
              <label key={a.code} className="flex min-h-[36px] cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  checked={selectedAmenities.includes(a.code)}
                  onChange={() => toggleAmenity(a.code)}
                  className="h-4 w-4 accent-[var(--color-brand-orange)]"
                />
                <span>{a.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
