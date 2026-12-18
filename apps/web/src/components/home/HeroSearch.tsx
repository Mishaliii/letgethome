'use client';

import { ChevronLeft, ChevronRight, LocateFixed, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { HERO_SLIDES } from '../../config/home-placeholders';
import { DemoImage } from '../shared/DemoImage';

export interface SearchSubmitParams {
  q: string;
  type: 'HOURLY' | 'DAILY';
  date: string;
  startTime?: string;
  checkOutDate?: string;
  hours: number;
  guests: number;
  lat?: number;
  lng?: number;
}

interface HeroSearchProps {
  onNearMe: (params: SearchSubmitParams) => void;
  nearMeLoading: boolean;
}

export function HeroSearch({ onNearMe, nearMeLoading }: HeroSearchProps) {
  const router = useRouter();
  const [slideIdx, setSlideIdx] = useState(0);
  const [mode, setMode] = useState<'HOURLY' | 'DAILY'>('HOURLY');
  const [q, setQ] = useState('Kochi');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('14:00');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [hours, setHours] = useState(3);
  const [guests, setGuests] = useState(2);
  const [geoError, setGeoError] = useState('');

  const slide = HERO_SLIDES[slideIdx];

  function handleNearMe() {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Location is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onNearMe({
          q: '',
          type: mode,
          date,
          startTime,
          checkOutDate,
          hours,
          guests,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => setGeoError('Unable to read your location. Search by city instead.'),
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    qs.set('type', mode);
    if (date) qs.set(mode === 'HOURLY' ? 'date' : 'checkIn', date);
    if (mode === 'HOURLY') {
      if (startTime) qs.set('startTime', startTime);
      qs.set('hours', String(hours));
    } else if (checkOutDate) {
      qs.set('checkOut', checkOutDate);
    }
    qs.set('guests', String(guests));
    router.push(`/stays?${qs.toString()}`);
  }

  return (
    <section id="search-bar" className="lgh-container pt-4 pb-10">
      <div className="relative">
        <div
          className={`relative flex min-h-[320px] items-center overflow-hidden rounded-2xl bg-gradient-to-br ${slide.bgClass} px-6 py-12 text-white md:min-h-[380px] md:px-14`}
        >
          <div className="pointer-events-none absolute inset-0">
            <DemoImage src={slide.imageUrl} alt={slide.subtitle} className="h-full w-full object-cover opacity-55" />
          </div>
          <div className="relative z-10 max-w-xl">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
              {slide.title}
              <span className="block font-medium">{slide.subtitle}</span>
            </h1>
            <p className="mt-3 text-sm text-white/90 sm:text-base">{slide.caption}</p>
          </div>

          <button
            type="button"
            onClick={() => setSlideIdx((i) => (i === 0 ? HERO_SLIDES.length - 1 : i - 1))}
            className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/55"
            aria-label="Previous hero slide"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
            className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/55"
            aria-label="Next hero slide"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="relative z-10 mx-auto -mt-12 w-[94%] rounded-xl border border-[var(--color-card-border)] bg-white p-4 shadow-lg md:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-[var(--color-cream-page)] p-1">
              {(['HOURLY', 'DAILY'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMode(t)}
                  className={`min-h-[44px] rounded-full px-5 text-sm font-semibold transition-colors ${
                    mode === t
                      ? 'bg-[var(--color-brand-orange)] text-white'
                      : 'text-[var(--color-ink)] hover:text-[var(--color-brand-orange)]'
                  }`}
                >
                  {t === 'HOURLY' ? 'Hourly' : 'Daily'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleNearMe}
              disabled={nearMeLoading}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--color-input-border)] px-4 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
            >
              <LocateFixed className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              <span>{nearMeLoading ? 'Locating...' : 'Near me'}</span>
            </button>
          </div>

          <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${mode === 'HOURLY' ? 'lg:grid-cols-6' : 'lg:grid-cols-5'}`}>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">City or area</span>
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Kochi, Trivandrum, Kollam"
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">
                {mode === 'HOURLY' ? 'Date' : 'Check-in'}
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
            </label>

            {mode === 'HOURLY' ? (
              <>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Start time</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Duration</span>
                  <select
                    value={hours}
                    onChange={(e) => setHours(Number(e.target.value))}
                    className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
                  >
                    <option value={3}>3 hours</option>
                    <option value={6}>6 hours</option>
                    <option value={12}>12 hours</option>
                  </select>
                </label>
              </>
            ) : (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Check-out</span>
                <input
                  type="date"
                  value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
                />
              </label>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--color-ink-muted)]">Guests</span>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              >
                <option value={1}>1 guest</option>
                <option value={2}>2 guests</option>
                <option value={4}>4 guests</option>
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--color-brand-bright)] px-5 text-sm font-bold text-[var(--color-dark-panel)] hover:opacity-95"
                aria-label="Search stays"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Search stays</span>
              </button>
            </div>
          </div>

          {geoError && <p className="mt-2 text-xs text-red-600">{geoError}</p>}
        </form>
      </div>
    </section>
  );
}
