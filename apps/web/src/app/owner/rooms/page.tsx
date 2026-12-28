'use client';

import type { CatalogMetaResponse, OwnerPropertySummary } from '@letgethome/types';
import { RatePlanType } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { OwnerRoomEditorForm } from '../../../components/owner/OwnerRoomEditorForm';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import { fetchCatalogMeta, fetchOwnerProperties, setRoomRatePlans } from '../../../lib/owner-api';

export default function OwnerRoomsPage() {
  const { accessToken, user } = useAuth();
  const [properties, setProperties] = useState<OwnerPropertySummary[]>([]);
  const [meta, setMeta] = useState<CatalogMetaResponse | null>(null);
  const [selectedPropId, setSelectedPropId] = useState('');
  const [editingRoom, setEditingRoom] = useState<OwnerPropertySummary['rooms'][number] | null>(null);
  const [hourlyInr, setHourlyInr] = useState('799');
  const [hourlySlot, setHourlySlot] = useState('3');
  const [dailyInr, setDailyInr] = useState('2499');
  const [rateRoomId, setRateRoomId] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadProperties = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    try {
      const [list, catalog] = await Promise.all([fetchOwnerProperties(accessToken), fetchCatalogMeta()]);
      setProperties(list);
      setMeta(catalog);
      if (!selectedPropId && list[0]) setSelectedPropId(list[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load rooms.');
    }
  }, [accessToken, selectedPropId, user?.ownerStatus]);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  const currentProperty = properties.find((p) => p.id === selectedPropId) ?? properties[0];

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
    <OwnerShell title="Rooms & rate plans" subtitle="Add rooms with specs/amenities and configure hourly (3/6/12h) and daily rates.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        {properties.length === 0 ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            No properties yet. Add your first property under My properties before creating rooms and rate plans.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="room-prop-select" className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">
              Property
            </label>
            <select
              id="room-prop-select"
              value={currentProperty?.id ?? ''}
              onChange={(e) => {
                setSelectedPropId(e.target.value);
                setEditingRoom(null);
              }}
              className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}

        {currentProperty && accessToken && meta && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <OwnerRoomEditorForm
              key={editingRoom?.id ?? 'new'}
              propertyId={currentProperty.id}
              propertyName={currentProperty.name}
              editing={editingRoom}
              amenities={meta.amenities}
              accessToken={accessToken}
              onCancelEdit={() => setEditingRoom(null)}
              onSaved={async () => {
                setMsg(editingRoom ? 'Room updated.' : 'Room added.');
                setEditingRoom(null);
                await loadProperties();
              }}
            />

            <div className="space-y-3">
              {currentProperty.rooms.map((r) => (
                <div key={r.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[var(--color-ink)]">{r.name} ({r.roomType})</h3>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        Max {r.maxGuests} guests · {r.bedSummary} · {r.sizeSqm ?? '—'} sqm · {r.bathroomCount ?? 1} bath
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingRoom(r)}
                        className="rounded-lg border border-[var(--color-input-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)]"
                      >
                        Edit room
                      </button>
                      <button
                        type="button"
                        onClick={() => setRateRoomId(r.id)}
                        className="rounded-lg border border-[var(--color-brand-orange)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-orange)]"
                      >
                        Set rates
                      </button>
                    </div>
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
