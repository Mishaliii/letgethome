'use client';

import type { CatalogMetaResponse, OwnerPropertyHighlight } from '@letgethome/types';
import { Plus, Trash2 } from 'lucide-react';

export interface DraftNearbyPlace {
  name: string;
  type: 'landmark' | 'transport' | 'airport' | 'hospital';
  distanceKm: string;
}

export interface DraftFaq {
  question: string;
  answer: string;
}

interface PropertyHighlightsExtrasFormProps {
  amenities: CatalogMetaResponse['amenities'];
  selectedAmenityIds: string[];
  onToggleAmenity: (id: string) => void;
  highlights: OwnerPropertyHighlight[];
  onHighlightsChange: (next: OwnerPropertyHighlight[]) => void;
  nearbyPlaces: DraftNearbyPlace[];
  onNearbyChange: (next: DraftNearbyPlace[]) => void;
  faqs: DraftFaq[];
  onFaqsChange: (next: DraftFaq[]) => void;
}

export function PropertyHighlightsExtrasForm({
  amenities,
  selectedAmenityIds,
  onToggleAmenity,
  highlights,
  onHighlightsChange,
  nearbyPlaces,
  onNearbyChange,
  faqs,
  onFaqsChange,
}: PropertyHighlightsExtrasFormProps) {
  const grouped = new Map<string, CatalogMetaResponse['amenities']>();
  for (const am of amenities) {
    const list = grouped.get(am.category) ?? [];
    list.push(am);
    grouped.set(am.category, list);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
        <p className="mb-3 text-xs font-bold uppercase text-[var(--color-ink-muted)]">Amenities (grouped)</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Array.from(grouped.entries()).map(([category, items]) => (
            <div key={category} className="rounded-lg bg-[var(--color-cream-page)] p-3">
              <p className="mb-2 text-xs font-bold text-[var(--color-ink)]">{category}</p>
              <div className="flex flex-wrap gap-2">
                {items.map((am) => (
                  <label key={am.id} className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-white px-2.5 text-xs">
                    <input
                      type="checkbox"
                      checked={selectedAmenityIds.includes(am.id)}
                      onChange={() => onToggleAmenity(am.id)}
                    />
                    <span>{am.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">Highlights (up to 4)</p>
          {highlights.length < 4 && (
            <button
              type="button"
              onClick={() => onHighlightsChange([...highlights, { iconKey: 'sparkles', title: '', text: '' }])}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-brand-orange)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add highlight
            </button>
          )}
        </div>
        <div className="space-y-2">
          {highlights.map((h, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[120px_1fr_1.5fr_36px]">
              <select
                aria-label={`Highlight ${i + 1} icon`}
                value={h.iconKey}
                onChange={(e) => onHighlightsChange(highlights.map((x, idx) => (idx === i ? { ...x, iconKey: e.target.value } : x)))}
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs"
              >
                <option value="sparkles">Sparkles</option>
                <option value="map-pin">Location</option>
                <option value="clock">Clock</option>
                <option value="wifi">Wi-Fi</option>
                <option value="shield">Verified</option>
              </select>
              <input
                type="text"
                aria-label={`Highlight ${i + 1} title`}
                placeholder="Title (e.g. Lake views)"
                value={h.title}
                onChange={(e) => onHighlightsChange(highlights.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)))}
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
              />
              <input
                type="text"
                aria-label={`Highlight ${i + 1} text`}
                placeholder="Short note"
                value={h.text}
                onChange={(e) => onHighlightsChange(highlights.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x)))}
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
              />
              <button
                type="button"
                aria-label={`Remove highlight ${i + 1}`}
                onClick={() => onHighlightsChange(highlights.filter((_, idx) => idx !== i))}
                className="flex h-[38px] items-center justify-center rounded-lg border border-[var(--color-card-border)] text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">Nearby places (up to 8)</p>
          {nearbyPlaces.length < 8 && (
            <button
              type="button"
              onClick={() => onNearbyChange([...nearbyPlaces, { name: '', type: 'landmark', distanceKm: '1.0' }])}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-brand-orange)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add nearby place
            </button>
          )}
        </div>
        <div className="space-y-2">
          {nearbyPlaces.map((np, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1.5fr_130px_100px_36px]">
              <input
                type="text"
                aria-label={`Nearby place ${i + 1} name`}
                placeholder="Place name"
                value={np.name}
                onChange={(e) => onNearbyChange(nearbyPlaces.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x)))}
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
              />
              <select
                aria-label={`Nearby place ${i + 1} type`}
                value={np.type}
                onChange={(e) =>
                  onNearbyChange(
                    nearbyPlaces.map((x, idx) =>
                      idx === i ? { ...x, type: e.target.value as DraftNearbyPlace['type'] } : x,
                    ),
                  )
                }
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs"
              >
                <option value="landmark">Landmark</option>
                <option value="transport">Transport</option>
                <option value="airport">Airport</option>
                <option value="hospital">Hospital</option>
              </select>
              <input
                type="number"
                step="0.1"
                min={0}
                aria-label={`Nearby place ${i + 1} km`}
                placeholder="km"
                value={np.distanceKm}
                onChange={(e) => onNearbyChange(nearbyPlaces.map((x, idx) => (idx === i ? { ...x, distanceKm: e.target.value } : x)))}
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
              />
              <button
                type="button"
                aria-label={`Remove nearby place ${i + 1}`}
                onClick={() => onNearbyChange(nearbyPlaces.filter((_, idx) => idx !== i))}
                className="flex h-[38px] items-center justify-center rounded-lg border border-[var(--color-card-border)] text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">FAQs (up to 8)</p>
          {faqs.length < 8 && (
            <button
              type="button"
              onClick={() => onFaqsChange([...faqs, { question: '', answer: '' }])}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-brand-orange)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add FAQ
            </button>
          )}
        </div>
        <div className="space-y-2">
          {faqs.map((faq, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.5fr_36px]">
              <input
                type="text"
                aria-label={`FAQ ${i + 1} question`}
                placeholder="Question"
                value={faq.question}
                onChange={(e) => onFaqsChange(faqs.map((x, idx) => (idx === i ? { ...x, question: e.target.value } : x)))}
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
              />
              <input
                type="text"
                aria-label={`FAQ ${i + 1} answer`}
                placeholder="Answer"
                value={faq.answer}
                onChange={(e) => onFaqsChange(faqs.map((x, idx) => (idx === i ? { ...x, answer: e.target.value } : x)))}
                className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
              />
              <button
                type="button"
                aria-label={`Remove FAQ ${i + 1}`}
                onClick={() => onFaqsChange(faqs.filter((_, idx) => idx !== i))}
                className="flex h-[38px] items-center justify-center rounded-lg border border-[var(--color-card-border)] text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
