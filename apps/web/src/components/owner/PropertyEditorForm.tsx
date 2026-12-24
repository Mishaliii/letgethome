'use client';

import type { CatalogMetaResponse, OwnerPropertyHighlight, OwnerPropertySummary } from '@letgethome/types';
import { PropertyType } from '@letgethome/types';
import { useState } from 'react';
import {
  attachPropertyPhoto,
  createOwnerProperty,
  setCoverPhoto,
  setOwnerAmenities,
  setOwnerFaqs,
  setOwnerNearbyPlaces,
  updateOwnerProperty,
  uploadOwnerFile,
} from '../../lib/owner-api';
import { PropertyDetailsFields, type PropertyDetailsState } from './PropertyDetailsFields';
import {
  PropertyHighlightsExtrasForm,
  type DraftFaq,
  type DraftNearbyPlace,
} from './PropertyHighlightsExtrasForm';
import { PropertyPhotoUploader } from './PropertyPhotoUploader';

interface PropertyEditorFormProps {
  meta: CatalogMetaResponse;
  editing: OwnerPropertySummary | null;
  accessToken: string;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

export function PropertyEditorForm({
  meta,
  editing,
  accessToken,
  onSaved,
  onCancel,
}: PropertyEditorFormProps) {
  const defaultCityId = editing?.cityId ?? meta.cities[0]?.id ?? '';
  const defaultAreaId =
    editing?.areaId ?? meta.areas.find((a) => a.cityId === defaultCityId)?.id ?? '';

  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<PropertyType>(editing?.type ?? PropertyType.HOMESTAY);
  const [cityId, setCityId] = useState(defaultCityId);
  const [areaId, setAreaId] = useState(defaultAreaId);
  const [addressLine, setAddressLine] = useState(editing?.addressLine ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [lat, setLat] = useState(String(editing?.lat ?? 9.9312));
  const [lng, setLng] = useState(String(editing?.lng ?? 76.2673));
  const [checkinTime, setCheckinTime] = useState(editing?.checkinTime ?? '12:00');
  const [checkoutTime, setCheckoutTime] = useState(editing?.checkoutTime ?? '11:00');

  const [details, setDetails] = useState<PropertyDetailsState>({
    bedrooms: String(editing?.bedrooms ?? 1),
    bathrooms: String(editing?.bathrooms ?? 1),
    areaSqft: String(editing?.areaSqft ?? 450),
    yearOpened: editing?.yearOpened ? String(editing.yearOpened) : '',
    totalRooms: editing?.totalRooms ? String(editing.totalRooms) : '',
    starClass: editing?.starClass !== null && editing?.starClass !== undefined ? String(editing.starClass) : '',
    googlePlaceId: editing?.googlePlaceId ?? '',
    about: editing?.about ?? '',
    languagesText: (editing?.languagesSpoken?.length ? editing.languagesSpoken : ['English', 'Malayalam']).join(', '),
    breakfastInr:
      editing?.breakfastPricePaise !== null && editing?.breakfastPricePaise !== undefined
        ? String(Math.round(editing.breakfastPricePaise / 100))
        : '',
    wifiFeeInr: String(Math.round((editing?.wifiFeePaise ?? 0) / 100)),
    announcements: editing?.announcements ?? '',
    houseRules: editing?.houseRules ?? '',
    policyNotes: editing?.policyNotes ?? '',
  });

  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    editing?.amenities.map((a) => a.amenityId) ?? [],
  );
  const [highlights, setHighlights] = useState<OwnerPropertyHighlight[]>(
    Array.isArray(editing?.highlights) ? editing.highlights : [],
  );
  const [nearbyPlaces, setNearbyPlaces] = useState<DraftNearbyPlace[]>(
    editing?.nearbyPlaces?.map((n) => ({ name: n.name, type: n.type, distanceKm: String(n.distanceKm) })) ?? [],
  );
  const [faqs, setFaqs] = useState<DraftFaq[]>(
    editing?.faqs?.map((f) => ({ question: f.question, answer: f.answer })) ?? [],
  );
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const cityAreas = meta.areas.filter((a) => a.cityId === cityId);

  function toggleAmenity(id: string) {
    setSelectedAmenities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const languagesSpoken = details.languagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanHighlights = highlights.filter((h) => h.title.trim() && h.text.trim());
      const v2Payload = {
        name: name.trim(),
        type,
        description: description.trim(),
        addressLine: addressLine.trim(),
        lat: Number(lat),
        lng: Number(lng),
        checkinTime,
        checkoutTime,
        bedrooms: Number(details.bedrooms) || 1,
        bathrooms: Number(details.bathrooms) || 1,
        areaSqft: Number(details.areaSqft) || 450,
        yearOpened: details.yearOpened.trim() ? Number(details.yearOpened) : null,
        totalRooms: details.totalRooms.trim() ? Number(details.totalRooms) : null,
        starClass: details.starClass !== '' ? Number(details.starClass) : null,
        googlePlaceId: details.googlePlaceId.trim() || null,
        about: details.about.trim() || null,
        highlights: cleanHighlights,
        languagesSpoken,
        breakfastPricePaise: details.breakfastInr.trim() ? Math.round(Number(details.breakfastInr) * 100) : null,
        wifiFeePaise: details.wifiFeeInr.trim() ? Math.round(Number(details.wifiFeeInr) * 100) : 0,
        announcements: details.announcements.trim() || null,
        houseRules: details.houseRules.trim() || null,
        policyNotes: details.policyNotes.trim() || null,
      };

      const propRes = editing
        ? await updateOwnerProperty(editing.id, v2Payload, accessToken)
        : await createOwnerProperty({ ...v2Payload, cityId, areaId }, accessToken);

      const propertyId = editing?.id ?? propRes.id;
      const cleanNearby = nearbyPlaces
        .filter((n) => n.name.trim())
        .map((n) => ({ name: n.name.trim(), type: n.type, distanceKm: Math.max(0, Number(n.distanceKm) || 0) }));
      const cleanFaqs = faqs
        .filter((f) => f.question.trim() && f.answer.trim())
        .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }));

      await Promise.all([
        setOwnerAmenities(propertyId, selectedAmenities, accessToken),
        setOwnerNearbyPlaces(propertyId, cleanNearby, accessToken),
        setOwnerFaqs(propertyId, cleanFaqs, accessToken),
      ]);

      const startOrder = editing?.photos.length ?? 0;
      for (let i = 0; i < pendingFiles.length; i++) {
        const uploaded = await uploadOwnerFile(pendingFiles[i], 'stays', accessToken);
        await attachPropertyPhoto(
          propertyId,
          {
            storageKey: uploaded.storageKey,
            url: uploaded.url,
            sortOrder: startOrder + i,
            isCover: startOrder === 0 && i === 0,
          },
          accessToken,
        );
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save property.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSetCover(photoId: string) {
    try {
      await setCoverPhoto(photoId, 'property', accessToken);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update cover photo.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[var(--color-ink)]">
          {editing ? `Edit ${editing.name}` : 'Add new property'}
        </h2>
        <button type="button" onClick={onCancel} className="text-xs font-semibold text-[var(--color-ink-muted)] underline">
          Cancel
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Property name" aria-label="Property name" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        <select value={type} onChange={(e) => setType(e.target.value as PropertyType)} aria-label="Property type" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm">
          {Object.values(PropertyType).map((pt) => (
            <option key={pt} value={pt}>{pt}</option>
          ))}
        </select>

        {!editing && (
          <>
            <select
              value={cityId}
              onChange={(e) => {
                const nextCity = e.target.value;
                setCityId(nextCity);
                setAreaId(meta.areas.find((a) => a.cityId === nextCity)?.id ?? '');
              }}
              aria-label="City"
              className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              {meta.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={areaId} onChange={(e) => setAreaId(e.target.value)} aria-label="Area" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm">
              {cityAreas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </>
        )}

        <input type="text" required value={addressLine} onChange={(e) => setAddressLine(e.target.value)} placeholder="Street address" aria-label="Street address" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm sm:col-span-2" />
        <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short search summary" aria-label="Property description" className="rounded-lg border border-[var(--color-input-border)] bg-white p-3 text-sm sm:col-span-2" />
        <input type="number" step="any" required value={lat} onChange={(e) => setLat(e.target.value)} aria-label="Latitude" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        <input type="number" step="any" required value={lng} onChange={(e) => setLng(e.target.value)} aria-label="Longitude" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        <input type="text" pattern="\d{2}:\d{2}" value={checkinTime} onChange={(e) => setCheckinTime(e.target.value)} aria-label="Check-in time" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
        <input type="text" pattern="\d{2}:\d{2}" value={checkoutTime} onChange={(e) => setCheckoutTime(e.target.value)} aria-label="Check-out time" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
      </div>

      <PropertyDetailsFields
        value={details}
        onChange={(patch) => setDetails((prev) => ({ ...prev, ...patch }))}
        starClassConfirmed={editing?.starClassConfirmed}
        googlePlaceIdConfirmed={editing?.googlePlaceIdConfirmed}
      />

      <PropertyHighlightsExtrasForm
        amenities={meta.amenities}
        selectedAmenityIds={selectedAmenities}
        onToggleAmenity={toggleAmenity}
        highlights={highlights}
        onHighlightsChange={setHighlights}
        nearbyPlaces={nearbyPlaces}
        onNearbyChange={setNearbyPlaces}
        faqs={faqs}
        onFaqsChange={setFaqs}
      />

      <PropertyPhotoUploader
        existingPhotos={editing?.photos ?? []}
        pendingFiles={pendingFiles}
        onFilesSelected={setPendingFiles}
        onSetCover={(photoId) => void handleSetCover(photoId)}
      />

      {error && <p className="text-xs font-medium text-red-600" role="alert">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-6 text-sm font-semibold text-white disabled:opacity-60"
      >
        {saving ? 'Saving & uploading...' : editing ? 'Save changes' : 'Create property'}
      </button>
    </form>
  );
}
