'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NearMeButton } from '../shared/NearMeButton';
import { HeroBannerSlides } from './HeroBannerSlides';

function formatLocalDateInput(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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
  const [mode, setMode] = useState<'HOURLY' | 'DAILY'>('HOURLY');
  const [q, setQ] = useState('Kochi');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('14:00');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [hours, setHours] = useState(3);
  const [guests, setGuests] = useState(2);

  useEffect(() => {
    setDate((prev) => prev || formatLocalDateInput(0));
    setCheckOutDate((prev) => prev || formatLocalDateInput(1));
  }, []);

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
        <HeroBannerSlides />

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

            <NearMeButton
              loading={nearMeLoading}
              onCoordinates={(lat, lng) =>
                onNearMe({ q: '', type: mode, date, startTime, checkOutDate, hours, guests, lat, lng })
              }
              onFallbackCity={(city) => {
                setQ(city);
                router.push(`/stays?q=${encodeURIComponent(city)}&type=${mode}&guests=${guests}`);
              }}
            />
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
        </form>
      </div>
    </section>
  );
}
