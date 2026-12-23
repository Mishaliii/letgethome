'use client';

import { LocateFixed } from 'lucide-react';
import { useState } from 'react';

const FALLBACK_CITIES = ['Kochi', 'Trivandrum', 'Kollam'];

interface NearMeButtonProps {
  loading?: boolean;
  onCoordinates: (lat: number, lng: number) => void;
  onFallbackCity: (city: string) => void;
  className?: string;
}

export function NearMeButton({
  loading = false,
  onCoordinates,
  onFallbackCity,
  className = '',
}: NearMeButtonProps) {
  const [locating, setLocating] = useState(false);
  const [geoMsg, setGeoMsg] = useState('');

  function handleClick() {
    setGeoMsg('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMsg('Location access is not supported in this browser. Pick a city below instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onCoordinates(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) {
          setGeoMsg('Location permission denied. Allow location in your browser or choose a city:');
        } else {
          setGeoMsg('Unable to read your location right now. Choose a city instead:');
        }
      },
      { timeout: 8000 },
    );
  }

  return (
    <div className="inline-flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading || locating}
        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--color-input-border)] bg-white px-4 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-brand-orange)] disabled:opacity-60 ${className}`}
      >
        <LocateFixed className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
        <span>{loading || locating ? 'Locating...' : 'Near me'}</span>
      </button>

      {geoMsg && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E8B36A] bg-[var(--color-offer-fill)] px-3 py-1.5 text-xs text-[var(--color-ink)]"
        >
          <span>{geoMsg}</span>
          {FALLBACK_CITIES.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => {
                setGeoMsg('');
                onFallbackCity(city);
              }}
              className="rounded bg-white px-2 py-0.5 font-semibold text-[var(--color-brand-orange)] underline"
            >
              {city}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
