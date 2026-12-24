'use client';

import { Award, Clock, MapPin, ShieldCheck, Sparkles, Star, UserCheck, Wifi } from 'lucide-react';
import type { PropertyDetailResponse } from '../../lib/api-client';
import { useSupport } from '../support/SupportContext';

interface HighlightsHostCardProps {
  property: PropertyDetailResponse;
  onJumpToLocation?: () => void;
}

function HighlightIcon({ iconKey }: { iconKey: string }) {
  const k = iconKey.toLowerCase();
  const cls = 'h-3.5 w-3.5 shrink-0 text-[var(--color-brand-orange)]';
  if (k.includes('map') || k.includes('loc')) return <MapPin className={cls} aria-hidden="true" />;
  if (k.includes('clock') || k.includes('time')) return <Clock className={cls} aria-hidden="true" />;
  if (k.includes('wifi')) return <Wifi className={cls} aria-hidden="true" />;
  if (k.includes('shield') || k.includes('safe')) return <ShieldCheck className={cls} aria-hidden="true" />;
  if (k.includes('star')) return <Star className={cls} aria-hidden="true" />;
  return <Sparkles className={cls} aria-hidden="true" />;
}

export function HighlightsHostCard({ property, onJumpToLocation }: HighlightsHostCardProps) {
  const { openCallbackModal } = useSupport();
  const highlights = property.highlights.slice(0, 3);
  const joinedLabel = new Date(property.hostCard.joinedAt).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
  const hostInitials = property.hostCard.ownerName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <section id="host" className="scroll-mt-36">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">Highlights</p>
          {highlights.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-xs">
              {highlights.map((h, i) => (
                <li key={`${h.title}-${i}`} className="flex items-start gap-2">
                  <span className="mt-0.5"><HighlightIcon iconKey={h.iconKey} /></span>
                  <span className="font-semibold text-[var(--color-ink)]">{h.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
              {property.bedrooms} bed · {property.bathrooms} bath · {property.areaSqft} sq ft
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--color-card-border)] bg-white p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-dark-panel)] text-xs font-bold text-white">
              {hostInitials || <UserCheck className="h-4 w-4" aria-hidden="true" />}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">Hosted by</p>
              <p className="truncate text-sm font-bold text-[var(--color-ink)]">{property.hostCard.ownerName}</p>
              <p className="text-[11px] text-[var(--color-ink-muted)]">Joined {joinedLabel}</p>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink)]">
            <span>
              <strong>{property.hostCard.propertyCount}</strong>{' '}
              {property.hostCard.propertyCount === 1 ? 'stay' : 'stays'}
            </span>
            {property.hostCard.reviewCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <Award className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                <strong>{property.hostCard.reviewCount}</strong> reviews
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              openCallbackModal({
                source: 'FOOTER',
                topic: `Host question for ${property.name} (${property.hostCard.ownerName})`,
                city: property.city.name,
              })
            }
            className="mt-2 text-xs font-bold text-[var(--color-brand-orange)] hover:underline"
          >
            Ask host team
          </button>
        </div>

        <div className="rounded-2xl border border-[var(--color-card-border)] bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Check-in &amp; Out
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-[var(--color-cream-page)] px-2.5 py-2">
              <span className="block text-[11px] text-[var(--color-ink-muted)]">Check-in</span>
              <span className="text-sm font-bold text-[var(--color-ink)]">{property.checkinTime ?? '12:00'}</span>
            </div>
            <div className="rounded-lg bg-[var(--color-cream-page)] px-2.5 py-2">
              <span className="block text-[11px] text-[var(--color-ink-muted)]">Check-out</span>
              <span className="text-sm font-bold text-[var(--color-ink)]">{property.checkoutTime ?? '11:00'}</span>
            </div>
          </div>
          {property.languagesSpoken.length > 0 && (
            <p className="mt-2 truncate text-[11px] text-[var(--color-ink-muted)]">
              Languages: <span className="font-semibold text-[var(--color-ink)]">{property.languagesSpoken.join(', ')}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (onJumpToLocation) onJumpToLocation();
            else document.getElementById('location')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="flex flex-col justify-between rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4 text-left transition-shadow hover:shadow-sm"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">Location snapshot</p>
            <p className="mt-1.5 text-sm font-bold text-[var(--color-ink)]">
              {property.area.name}, {property.city.name}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-ink-muted)]">
              {property.nearbyPlaces.length > 0
                ? `${property.nearbyPlaces.length} nearby landmarks listed`
                : `${property.lat.toFixed(4)}, ${property.lng.toFixed(4)}`}
            </p>
          </div>
          <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[var(--color-brand-orange)]">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            View map &amp; nearby
          </span>
        </button>
      </div>
    </section>
  );
}
