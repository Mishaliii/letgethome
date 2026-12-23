'use client';

import type { OwnerPropertySummary } from '@letgethome/types';
import { RatePlanType } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import {
  createOwnerRoom,
  fetchOwnerProperties,
  setRoomRatePlans,
} from '../../../lib/owner-api';

export default function OwnerRoomsPage() {
  const { accessToken, user } = useAuth();
  const [properties, setProperties] = useState<OwnerPropertySummary[]>([]);
  const [selectedPropId, setSelectedPropId] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomType, setRoomType] = useState('Deluxe');
  const [maxGuests, setMaxGuests] = useState('2');
  const [bedSummary, setBedSummary] = useState('1 Queen bed');
  const [bathSummary, setBathSummary] = useState('1 Attached bath');
  const [hourlyInr, setHourlyInr] = useState('799');
  const [hourlySlot, setHourlySlot] = useState('3');
  const [dailyInr, setDailyInr] = useState('2499');
  const [rateRoomId, setRateRoomId] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadProperties = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    try {
      const list = await fetchOwnerProperties(accessToken);
      setProperties(list);
      if (!selectedPropId && list[0]) setSelectedPropId(list[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load rooms.');
    }
  }, [accessToken, selectedPropId, user?.ownerStatus]);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  const currentProperty = properties.find((p) => p.id === selectedPropId) ?? properties[0];

  async function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !currentProperty) return;
    setError('');
    setMsg('');
    try {
      await createOwnerRoom(
        currentProperty.id,
        {
          name: roomName.trim(),
          roomType: roomType.trim(),
          maxGuests: Number(maxGuests),
          bedSummary: bedSummary.trim(),
          bathSummary: bathSummary.trim(),
        },
        accessToken,
      );
      setRoomName('');
      setMsg('Room added.');
      await loadProperties();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add room.');
    }
  }

  async function handleSaveRates(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !rateRoomId) return;
    setError('');
    setMsg('');
    try {
      const plans: Array<{
        type: RatePlanType;
        slotHours?: number;
        minHours?: number;
        pricePaise: number;
        activeDays: number[];
        isActive: boolean;
      }> = [];
      if (Number(hourlyInr) > 0) {
        plans.push({
          type: RatePlanType.HOURLY,
          slotHours: Number(hourlySlot),
          minHours: Number(hourlySlot),
          pricePaise: Math.round(Number(hourlyInr) * 100),
          activeDays: [0, 1, 2, 3, 4, 5, 6],
          isActive: true,
        });
      }
      if (Number(dailyInr) > 0) {
        plans.push({
          type: RatePlanType.DAILY,
          pricePaise: Math.round(Number(dailyInr) * 100),
          activeDays: [0, 1, 2, 3, 4, 5, 6],
          isActive: true,
        });
      }
      await setRoomRatePlans(rateRoomId, plans, accessToken);
      setMsg('Rate plans updated.');
      setRateRoomId('');
      await loadProperties();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save rate plans.');
    }
  }

  return (
    <OwnerShell title="Rooms & rate plans" subtitle="Add rooms and configure hourly packages (3/6/12h) and daily rates.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="room-prop-select" className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">
            Property
          </label>
          <select
            id="room-prop-select"
            value={currentProperty?.id ?? ''}
            onChange={(e) => setSelectedPropId(e.target.value)}
            className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        {currentProperty && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form onSubmit={handleAddRoom} className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
              <h2 className="text-base font-bold">Add room to {currentProperty.name}</h2>
              <input type="text" required value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="Room name (e.g. Lake Suite 101)" className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required value={roomType} onChange={(e) => setRoomType(e.target.value)} placeholder="Room type" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
                <input type="number" min={1} max={20} required value={maxGuests} onChange={(e) => setMaxGuests(e.target.value)} placeholder="Max guests" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
              </div>
              <input type="text" required value={bedSummary} onChange={(e) => setBedSummary(e.target.value)} placeholder="Bed summary" className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
              <input type="text" required value={bathSummary} onChange={(e) => setBathSummary(e.target.value)} placeholder="Bath summary" className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
              <button type="submit" className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white">
                Add room
              </button>
            </form>

            <div className="space-y-3">
              {currentProperty.rooms.map((r) => (
                <div key={r.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[var(--color-ink)]">{r.name} ({r.roomType})</h3>
                      <p className="text-xs text-[var(--color-ink-muted)]">Max {r.maxGuests} guests · {r.bedSummary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRateRoomId(r.id)}
                      className="rounded-lg border border-[var(--color-brand-orange)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-orange)]"
                    >
                      Set rates
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.ratePlans.map((rp) => (
                      <span key={rp.id} className="rounded-full bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-xs font-semibold">
                        {rp.type}{rp.slotHours ? ` ${rp.slotHours}h` : ''}: ₹{Math.round(rp.pricePaise / 100)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {rateRoomId && (
          <form onSubmit={handleSaveRates} className="space-y-3 rounded-xl border border-[var(--color-brand-orange)] bg-white p-5">
            <h2 className="text-base font-bold">Configure hourly &amp; daily rate plans</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select value={hourlySlot} onChange={(e) => setHourlySlot(e.target.value)} className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm">
                <option value="3">3 hours slot</option>
                <option value="6">6 hours slot</option>
                <option value="12">12 hours slot</option>
              </select>
              <input type="number" min={0} value={hourlyInr} onChange={(e) => setHourlyInr(e.target.value)} placeholder="Hourly price (INR)" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm" />
              <input type="number" min={0} value={dailyInr} onChange={(e) => setDailyInr(e.target.value)} placeholder="Daily price (INR)" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white">Save rate plans</button>
              <button type="button" onClick={() => setRateRoomId('')} className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] px-4 text-sm">Cancel</button>
            </div>
          </form>
        )}
      </div>
    </OwnerShell>
  );
}
