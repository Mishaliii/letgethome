'use client';

import { Search } from 'lucide-react';
import { NearMeButton } from '../shared/NearMeButton';

interface StaysSearchBarProps {
  type: 'HOURLY' | 'DAILY';
  draftQ: string;
  guests: number;
  onDraftQChange: (q: string) => void;
  onTypeChange: (type: 'HOURLY' | 'DAILY') => void;
  onGuestsChange: (guests: number) => void;
  onSubmitSearch: () => void;
  onNearMeCoords: (lat: number, lng: number) => void;
  onNearMeFallbackCity: (city: string) => void;
}

export function StaysSearchBar({
  type,
  draftQ,
  guests,
  onDraftQChange,
  onTypeChange,
  onGuestsChange,
  onSubmitSearch,
  onNearMeCoords,
  onNearMeFallbackCity,
}: StaysSearchBarProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitSearch();
      }}
      className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full bg-white p-1">
          {(['HOURLY', 'DAILY'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onTypeChange(t)}
              className={`min-h-[40px] rounded-full px-4 text-xs font-bold ${
                type === t ? 'bg-[var(--color-brand-orange)] text-white' : 'text-[var(--color-ink)]'
              }`}
            >
              {t === 'HOURLY' ? 'Hourly' : 'Daily'}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={draftQ}
          onChange={(e) => onDraftQChange(e.target.value)}
          placeholder="City or area (Kochi, Trivandrum, Kollam)"
          aria-label="City or area"
          className="min-h-[44px] min-w-[200px] flex-1 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
        />

        <select
          value={guests}
          onChange={(e) => onGuestsChange(Number(e.target.value))}
          aria-label="Guests"
          className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
        >
          <option value={1}>1 guest</option>
          <option value={2}>2 guests</option>
          <option value={4}>4 guests</option>
        </select>

        <NearMeButton
          className="rounded-lg px-3.5"
          onCoordinates={onNearMeCoords}
          onFallbackCity={onNearMeFallbackCity}
        />

        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Search</span>
        </button>
      </div>
    </form>
  );
}
