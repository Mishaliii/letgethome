'use client';

import { Bath, BedDouble, Maximize2, Users } from 'lucide-react';
import { useState } from 'react';
import type { PropertyDetailResponse, PropertyDetailRoom } from '../../lib/api-client';
import { DemoImage } from '../shared/DemoImage';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

const ROOM_FILTERS = [
  { id: 'breakfast', label: 'Breakfast included' },
  { id: 'free_cancel', label: 'Free cancellation' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'queen', label: 'Queen bed' },
  { id: 'mountain', label: 'Mountain view' },
  { id: 'city', label: 'City view' },
  { id: 'balcony', label: 'Balcony or terrace' },
  { id: 'two_plus_bed', label: '2+ bedrooms' },
] as const;

type RoomFilterId = (typeof ROOM_FILTERS)[number]['id'];

interface RoomSelectorSectionProps {
  property: PropertyDetailResponse;
  selectedRoomId: string;
  selectedRatePlanId: string;
  onSelectRatePlan: (roomId: string, ratePlanId: string, type: 'HOURLY' | 'DAILY', hours: number) => void;
}

export function RoomSelectorSection({
  property,
  selectedRoomId,
  selectedRatePlanId,
  onSelectRatePlan,
}: RoomSelectorSectionProps) {
  const [activeFilters, setActiveFilters] = useState<RoomFilterId[]>([]);
  const hasBreakfastAmenity = property.amenities.some((a) => a.amenity.code.includes('breakfast'));
  const supportsBreakfast = property.breakfastPricePaise !== null || hasBreakfastAmenity;

  function toggleFilter(id: RoomFilterId) {
    setActiveFilters((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }

  function roomMatches(room: PropertyDetailRoom): boolean {
    for (const f of activeFilters) {
      if (f === 'breakfast' && !supportsBreakfast) return false;
      if (f === 'free_cancel' && room.ratePlans.length === 0) return false;
      if (f === 'kitchen' && !room.hasKitchen) return false;
      if (f === 'queen' && !/queen/i.test(room.bedSummary ?? '')) return false;
      if (f === 'mountain' && !room.viewTags.includes('mountain')) return false;
      if (f === 'city' && !room.viewTags.includes('city')) return false;
      if (f === 'balcony' && !room.hasBalcony) return false;
      if (f === 'two_plus_bed' && property.bedrooms < 2) return false;
    }
    return true;
  }

  const filteredRooms = property.rooms.filter(roomMatches);
  const fallbackCover = property.photos[0]?.url ?? null;

  return (
    <section id="rooms" className="scroll-mt-36 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-[var(--color-ink)]">Select your room</h2>
        {activeFilters.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveFilters([])}
            className="text-xs font-bold text-[var(--color-brand-orange)] hover:underline"
          >
            Clear room filters ({activeFilters.length})
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Room filters">
        {ROOM_FILTERS.map((f) => {
          const pressed = activeFilters.includes(f.id);
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggleFilter(f.id)}
              className={`min-h-[36px] rounded-full border px-3 text-xs font-semibold transition-colors ${
                pressed
                  ? 'border-[var(--color-brand-orange)] bg-[var(--color-brand-orange)] text-white'
                  : 'border-[var(--color-card-border)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]'
              }`}
            >
              {f.label}
              {f.id === 'free_cancel' && SHOW_TODO ? ' (TODO-confirm)' : ''}
            </button>
          );
        })}
      </div>

      {filteredRooms.length === 0 ? (
        <div className="rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 text-sm text-[var(--color-ink-muted)]">
          No rooms match the selected filters. Clear one or more filters to view all rooms.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRooms.map((room) => {
            const roomImg = room.photos[0]?.url ?? fallbackCover;
            const isSelectedRoom = room.id === selectedRoomId;
            return (
              <article
                key={room.id}
                className={`overflow-hidden rounded-2xl border bg-white p-4 transition-shadow ${
                  isSelectedRoom ? 'border-[var(--color-brand-orange)] shadow-sm' : 'border-[var(--color-card-border)]'
                }`}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
                  <div className="relative h-36 overflow-hidden rounded-xl bg-[var(--color-cream-page)]">
                    <DemoImage src={roomImg} alt={room.name} sizes="180px" className="object-cover" />
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[var(--color-ink)]">
                          {room.name} — {room.roomType}
                        </h3>
                        <div className="mt-1 flex flex-wrap gap-3 text-xs text-[var(--color-ink-muted)]">
                          {room.sizeSqm && (
                            <span className="inline-flex items-center gap-1">
                              <Maximize2 className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                              {room.sizeSqm} sqm
                            </span>
                          )}
                          {room.bedSummary && (
                            <span className="inline-flex items-center gap-1">
                              <BedDouble className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                              {room.bedSummary}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Bath className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                            {room.bathroomCount} bath
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                            Up to {room.maxGuests} guests
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {room.hasKitchen && <span className="rounded bg-[var(--color-cream-page)] px-2 py-0.5 font-medium">Kitchen</span>}
                      {room.hasBalcony && <span className="rounded bg-[var(--color-cream-page)] px-2 py-0.5 font-medium">Balcony</span>}
                      {room.viewTags.map((v) => (
                        <span key={v} className="rounded bg-[var(--color-cream-page)] px-2 py-0.5 font-medium capitalize">
                          {v} view
                        </span>
                      ))}
                      {room.roomAmenities.slice(0, 3).map((ra) => (
                        <span key={ra.code} className="rounded bg-[var(--color-cream-chip)] px-2 py-0.5 font-medium">
                          {ra.label}
                        </span>
                      ))}
                    </div>

                    <div className="space-y-2 border-t border-[var(--color-divider)] pt-2.5">
                      <p className="text-[11px] font-bold uppercase text-[var(--color-ink-muted)]">Rate options</p>
                      <div className="flex flex-wrap gap-2">
                        {room.ratePlans.map((rp) => {
                          const isSelectedPlan = isSelectedRoom && rp.id === selectedRatePlanId;
                          const label = rp.type === 'HOURLY' ? `${rp.slotHours ?? 3} hours` : 'Per night';
                          const roomOnlyRupees = Math.round(rp.pricePaise / 100);
                          const hasBreakfastAddon =
                            rp.type === 'DAILY' && property.breakfastPricePaise !== null && property.breakfastPricePaise > 0;

                          return (
                            <div key={rp.id} className="flex flex-col gap-1">
                              <button
                                type="button"
                                aria-pressed={isSelectedPlan}
                                onClick={() => onSelectRatePlan(room.id, rp.id, rp.type, rp.slotHours ?? 3)}
                                className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-left text-xs font-bold transition-colors ${
                                  isSelectedPlan
                                    ? 'border-[var(--color-brand-orange)] bg-[var(--color-brand-orange)] text-white'
                                    : 'border-[var(--color-card-border)] bg-[var(--color-cream-page)] text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]'
                                }`}
                              >
                                {label} · Room only ₹{roomOnlyRupees}
                              </button>
                              {hasBreakfastAddon && (
                                <span className="px-1 text-[11px] text-[var(--color-ink-muted)]">
                                  With breakfast: ₹{Math.round((rp.pricePaise + (property.breakfastPricePaise ?? 0)) / 100)}
                                  {SHOW_TODO ? ' (TODO-confirm add-on at stay)' : ' (breakfast paid at property)'}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
