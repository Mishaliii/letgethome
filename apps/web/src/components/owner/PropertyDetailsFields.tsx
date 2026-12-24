'use client';

export interface PropertyDetailsState {
  bedrooms: string;
  bathrooms: string;
  areaSqft: string;
  yearOpened: string;
  totalRooms: string;
  starClass: string;
  googlePlaceId: string;
  about: string;
  languagesText: string;
  breakfastInr: string;
  wifiFeeInr: string;
  announcements: string;
  houseRules: string;
  policyNotes: string;
}

interface PropertyDetailsFieldsProps {
  value: PropertyDetailsState;
  onChange: (patch: Partial<PropertyDetailsState>) => void;
  starClassConfirmed?: boolean;
  googlePlaceIdConfirmed?: boolean;
}

export function PropertyDetailsFields({
  value,
  onChange,
  starClassConfirmed,
  googlePlaceIdConfirmed,
}: PropertyDetailsFieldsProps) {
  return (
    <div className="space-y-4 rounded-xl border border-[var(--color-card-border)] bg-white p-4">
      <p className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">Property specs &amp; policies</p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Bedrooms *</span>
          <input
            type="number"
            min={1}
            max={50}
            required
            aria-label="Bedrooms"
            value={value.bedrooms}
            onChange={(e) => onChange({ bedrooms: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Bathrooms *</span>
          <input
            type="number"
            min={1}
            max={50}
            required
            aria-label="Bathrooms"
            value={value.bathrooms}
            onChange={(e) => onChange({ bathrooms: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Area (sq ft) *</span>
          <input
            type="number"
            min={50}
            max={100000}
            required
            aria-label="Area sq ft"
            value={value.areaSqft}
            onChange={(e) => onChange({ areaSqft: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Year opened</span>
          <input
            type="number"
            min={1900}
            max={2100}
            aria-label="Year opened"
            value={value.yearOpened}
            onChange={(e) => onChange({ yearOpened: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Total rooms</span>
          <input
            type="number"
            min={1}
            max={500}
            aria-label="Total rooms"
            value={value.totalRooms}
            onChange={(e) => onChange({ totalRooms: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">
            Proposed star class ({starClassConfirmed ? 'Admin confirmed' : 'Shown after admin confirmation'})
          </span>
          <select
            aria-label="Proposed star class"
            value={value.starClass}
            onChange={(e) => onChange({ starClass: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          >
            <option value="">None / Unrated</option>
            <option value="1">1 Star</option>
            <option value="2">2 Stars</option>
            <option value="3">3 Stars</option>
            <option value="4">4 Stars</option>
            <option value="5">5 Stars</option>
          </select>
        </label>
      </div>

      <label className="block text-xs">
        <span className="mb-1 block font-medium">About the property (min 20 characters for approval) *</span>
        <textarea
          rows={3}
          aria-label="About property"
          value={value.about}
          onChange={(e) => onChange({ about: e.target.value })}
          placeholder="Share detailed story, room comfort, neighbourhood atmosphere, and guest conveniences"
          className="w-full rounded-lg border border-[var(--color-input-border)] p-3 text-sm"
        />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Languages spoken (comma-separated) *</span>
          <input
            type="text"
            aria-label="Languages spoken"
            value={value.languagesText}
            onChange={(e) => onChange({ languagesText: e.target.value })}
            placeholder="English, Malayalam, Hindi"
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Breakfast charge (INR, blank if N/A)</span>
          <input
            type="number"
            min={0}
            aria-label="Breakfast price INR"
            value={value.breakfastInr}
            onChange={(e) => onChange({ breakfastInr: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Wi-Fi fee (INR, 0 for free)</span>
          <input
            type="number"
            min={0}
            aria-label="Wi-Fi fee INR"
            value={value.wifiFeeInr}
            onChange={(e) => onChange({ wifiFeeInr: e.target.value })}
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block text-xs">
          <span className="mb-1 block font-medium">Announcements</span>
          <input
            type="text"
            aria-label="Announcements"
            value={value.announcements}
            onChange={(e) => onChange({ announcements: e.target.value })}
            placeholder="e.g. Early luggage drop available at front desk"
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block font-medium">House rules &amp; extras</span>
          <input
            type="text"
            aria-label="House rules"
            value={value.houseRules}
            onChange={(e) => onChange({ houseRules: e.target.value })}
            placeholder="e.g. Valid photo ID required at check-in; quiet hours after 10 PM"
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </label>
      </div>

      <label className="block text-xs">
        <span className="mb-1 block font-medium">
          Google Place ID (optional · {googlePlaceIdConfirmed ? 'Admin confirmed' : 'Shown after admin confirmation'})
        </span>
        <input
          type="text"
          aria-label="Google Place ID"
          value={value.googlePlaceId}
          onChange={(e) => onChange({ googlePlaceId: e.target.value })}
          placeholder="e.g. ChIJN1t_tDeuEmsRUsoyG83frY4"
          className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
        />
      </label>
    </div>
  );
}
