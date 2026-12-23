'use client';

import type { CatalogMetaResponse, OwnerPropertySummary } from '@letgethome/types';
import { useState } from 'react';
import { createOwnerRoom, setRoomAmenities, updateOwnerRoom } from '../../lib/owner-api';

interface OwnerRoomEditorFormProps {
  propertyId: string;
  propertyName: string;
  editing: OwnerPropertySummary['rooms'][number] | null;
  amenities: CatalogMetaResponse['amenities'];
  accessToken: string;
  onSaved: () => Promise<void>;
  onCancelEdit: () => void;
}

const VIEW_OPTIONS = ['mountain', 'city', 'lake', 'beach'] as const;

export function OwnerRoomEditorForm({
  propertyId,
  propertyName,
  editing,
  amenities,
  accessToken,
  onSaved,
  onCancelEdit,
}: OwnerRoomEditorFormProps) {
  const [name, setName] = useState(editing?.name ?? '');
  const [roomType, setRoomType] = useState(editing?.roomType ?? 'Deluxe');
  const [maxGuests, setMaxGuests] = useState(String(editing?.maxGuests ?? 2));
  const [sizeSqm, setSizeSqm] = useState(editing?.sizeSqm ? String(editing.sizeSqm) : '24');
  const [bathroomCount, setBathroomCount] = useState(String(editing?.bathroomCount ?? 1));
  const [bedSummary, setBedSummary] = useState(editing?.bedSummary ?? '1 Queen bed');
  const [bathSummary, setBathSummary] = useState(editing?.bathSummary ?? '1 Attached bath');
  const [viewTags, setViewTags] = useState<string[]>(editing?.viewTags ?? []);
  const [hasKitchen, setHasKitchen] = useState(editing?.hasKitchen ?? false);
  const [hasBalcony, setHasBalcony] = useState(editing?.hasBalcony ?? false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    editing?.amenities?.map((a) => a.amenityId) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function toggleView(tag: string) {
    setViewTags((prev) => (prev.includes(tag) ? prev.filter((v) => v !== tag) : [...prev, tag]));
  }

  function toggleAmenity(id: string) {
    setSelectedAmenities((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        roomType: roomType.trim(),
        maxGuests: Number(maxGuests) || 2,
        bedSummary: bedSummary.trim(),
        bathSummary: bathSummary.trim(),
        sizeSqm: Number(sizeSqm) || 24,
        bathroomCount: Number(bathroomCount) || 1,
        viewTags,
        hasKitchen,
        hasBalcony,
      };
      const saved = editing
        ? await updateOwnerRoom(editing.id, payload, accessToken)
        : await createOwnerRoom(propertyId, payload, accessToken);
      await setRoomAmenities(saved.id, selectedAmenities, accessToken);
      if (!editing) {
        setName('');
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save room.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">
          {editing ? `Edit ${editing.name}` : `Add room to ${propertyName}`}
        </h2>
        {editing && (
          <button type="button" onClick={onCancelEdit} className="text-xs font-semibold text-[var(--color-ink-muted)] underline">
            Cancel edit
          </button>
        )}
      </div>

      <input type="text" required aria-label="Room name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Room name (e.g. Lake Suite 101)" className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />

      <div className="grid grid-cols-2 gap-2">
        <input type="text" required aria-label="Room type" value={roomType} onChange={(e) => setRoomType(e.target.value)} placeholder="Room type" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        <input type="number" min={1} max={20} required aria-label="Max guests" value={maxGuests} onChange={(e) => setMaxGuests(e.target.value)} placeholder="Max guests" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        <input type="number" min={5} max={2000} required aria-label="Room size sqm" value={sizeSqm} onChange={(e) => setSizeSqm(e.target.value)} placeholder="Size (sqm)" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        <input type="number" min={1} max={20} required aria-label="Bathroom count" value={bathroomCount} onChange={(e) => setBathroomCount(e.target.value)} placeholder="Bathrooms" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
      </div>

      <input type="text" required aria-label="Bed summary" value={bedSummary} onChange={(e) => setBedSummary(e.target.value)} placeholder="Bed summary (e.g. 1 Queen bed)" className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
      <input type="text" required aria-label="Bath summary" value={bathSummary} onChange={(e) => setBathSummary(e.target.value)} placeholder="Bath summary" className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />

      <div className="space-y-2 rounded-lg bg-white p-3 text-xs">
        <p className="font-bold text-[var(--color-ink-muted)]">View tags &amp; room features</p>
        <div className="flex flex-wrap gap-3">
          {VIEW_OPTIONS.map((tag) => (
            <label key={tag} className="inline-flex items-center gap-1.5 capitalize">
              <input type="checkbox" checked={viewTags.includes(tag)} onChange={() => toggleView(tag)} />
              <span>{tag} view</span>
            </label>
          ))}
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={hasKitchen} onChange={(e) => setHasKitchen(e.target.checked)} />
            <span>Kitchen / Kitchenette</span>
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={hasBalcony} onChange={(e) => setHasBalcony(e.target.checked)} />
            <span>Balcony or terrace</span>
          </label>
        </div>
      </div>

      <div className="space-y-2 rounded-lg bg-white p-3 text-xs">
        <p className="font-bold text-[var(--color-ink-muted)]">Room amenities</p>
        <div className="flex flex-wrap gap-2">
          {amenities.map((am) => (
            <label key={am.id} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-cream-page)] px-2.5 py-1">
              <input
                type="checkbox"
                checked={selectedAmenities.includes(am.id)}
                onChange={() => toggleAmenity(am.id)}
              />
              <span>{am.label}</span>
            </label>
          ))}
        </div>
      </div>

      {error && <p className="text-xs text-red-600" role="alert">{error}</p>}

      <button type="submit" disabled={saving} className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white disabled:opacity-60">
        {saving ? 'Saving...' : editing ? 'Save room' : 'Add room'}
      </button>
    </form>
  );
}
