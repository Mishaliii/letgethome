'use client';

import type { PropertySummaryResponse } from '@letgethome/types';
import { ArrowRight, Gift, MapPin, PhoneCall, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { CITY_TILES, POPULAR_TABS, REWARD_TEASER } from '../../config/home-placeholders';
import { submitCallbackRequest, type CollectionItemResponse } from '../../lib/api-client';
import { CompactStayCard } from '../shared/CompactStayCard';
import { useSupport } from '../support/SupportContext';

interface PopularRewardsProps {
  stays: PropertySummaryResponse[];
  collections: CollectionItemResponse[];
  excludedTopIds?: string[];
  onSelectCity: (slug: string) => void;
}

export function PopularRewardsSection({
  stays,
  collections,
  excludedTopIds = [],
  onSelectCity,
}: PopularRewardsProps) {
  const { openCallbackModal } = useSupport();
  const [popTab, setPopTab] = useState<string>(POPULAR_TABS[0].id);
  const [cbName, setCbName] = useState('');
  const [cbPhone, setCbPhone] = useState('');
  const [cbCity, setCbCity] = useState('Kochi');
  const [cbStatus, setCbStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');

  const beachIds = new Set(
    collections
      .filter((c) => c.slug.includes('beach') || c.slug.includes('backwater'))
      .flatMap((c) => c.items.map((i) => i.property.id)),
  );
  const excludedSet = new Set(excludedTopIds);

  const tabMatches: PropertySummaryResponse[] =
    popTab === 'hourly'
      ? stays.filter((s) => s.minHourlyPaise !== null)
      : popTab === 'daily'
        ? stays.filter((s) => s.minDailyPaise !== null)
        : stays.filter((s) => beachIds.has(s.id));

  const distinctMatches = tabMatches.filter((s) => !excludedSet.has(s.id));
  const popularStays = (distinctMatches.length > 0 ? distinctMatches : tabMatches).slice(0, 3);
  const popularViewMoreHref =
    popTab === 'hourly'
      ? '/stays?type=HOURLY'
      : popTab === 'daily'
        ? '/stays?type=DAILY'
        : '/stays';

  async function handleCallback(e: React.FormEvent) {
    e.preventDefault();
    setCbStatus('submitting');
    try {
      await submitCallbackRequest({ name: cbName, phone: cbPhone, city: cbCity, source: 'HOME_FORM' });
      setCbStatus('sent');
      setCbName('');
      setCbPhone('');
    } catch {
      setCbStatus('error');
    }
  }

  return (
    <>
      <section id="popular-kerala" className="lgh-container py-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[var(--color-ink)]">Popular in Kerala</h2>
          {popularStays.length > 0 && (
            <Link
              href={popularViewMoreHref}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--color-brand-orange)] px-3.5 text-xs font-bold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
            >
              <span>View more</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-b border-[var(--color-divider)] pb-3">
          {POPULAR_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPopTab(t.id)}
              className={`min-h-[44px] rounded-lg px-4 text-xs font-bold tracking-wide ${
                popTab === t.id
                  ? 'bg-[var(--color-dark-panel)] text-white'
                  : 'bg-[var(--color-cream-page)] text-[var(--color-ink)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {popularStays.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 text-sm text-[var(--color-ink-muted)]">
            No stays found for this category yet. Try another tab or browse Featured stays.
          </div>
        ) : (
          <div className="lgh-fade-in mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {popularStays.map((item, idx) => (
              <div key={item.id} className={idx === 2 ? 'hidden sm:block' : ''}>
                <CompactStayCard stay={item} prefetchOnView={idx < 2} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="lgh-container py-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
            <div className="flex items-center gap-2 text-[var(--color-brand-orange)]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-bold uppercase">Rewards (Preview)</span>
            </div>
            <h3 className="mt-2 text-xl font-bold">{REWARD_TEASER.headline}</h3>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{REWARD_TEASER.subtext}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {REWARD_TEASER.tiers.map((tier) => (
                <span key={tier} className="rounded-full bg-[var(--color-cream-chip)] px-3 py-1 text-xs font-semibold">
                  {tier}
                </span>
              ))}
            </div>
            <Link
              href="/rewards"
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white"
            >
              View my rewards
            </Link>
          </div>

          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-offer-fill)] p-6">
            <div className="flex items-center gap-2 text-[var(--color-brand-orange)]">
              <Gift className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-bold uppercase">Gift Cards (Preview)</span>
            </div>
            <h3 className="mt-2 text-xl font-bold">{REWARD_TEASER.giftHeadline}</h3>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{REWARD_TEASER.giftSubtext}</p>
            <Link
              href="/gift-cards"
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-[var(--color-dark-panel)] px-4 text-xs font-semibold text-white"
            >
              Buy or redeem gift card
            </Link>
          </div>
        </div>
      </section>

      <section id="our-cities" className="lgh-container py-6 text-center">
        <h2 className="text-lg font-bold text-[var(--color-ink)]">Our cities</h2>
        <div className="mt-3 flex flex-wrap justify-center gap-3">
          {CITY_TILES.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => onSelectCity(c.slug)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--color-card-border)] bg-white px-5 text-sm font-medium hover:border-[var(--color-brand-orange)]"
            >
              <MapPin className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="callback" className="lgh-container py-6">
        <form
          onSubmit={handleCallback}
          className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[var(--color-brand-orange)]">
              <PhoneCall className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Request a callback</h2>
            </div>
            <button
              type="button"
              onClick={() => openCallbackModal({ source: 'HOME_FORM', city: cbCity || undefined })}
              className="text-xs font-semibold text-[var(--color-brand-orange)] underline"
            >
              Open callback dialog
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              minLength={2}
              value={cbName}
              onChange={(e) => setCbName(e.target.value)}
              placeholder="Your name"
              aria-label="Your name"
              className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
            <input
              type="tel"
              required
              minLength={7}
              value={cbPhone}
              onChange={(e) => setCbPhone(e.target.value)}
              placeholder="Phone number"
              aria-label="Phone number"
              className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
            <input
              type="text"
              value={cbCity}
              onChange={(e) => setCbCity(e.target.value)}
              placeholder="City"
              aria-label="Preferred city"
              className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            />
            <button
              type="submit"
              disabled={cbStatus === 'submitting'}
              className="min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white"
            >
              {cbStatus === 'submitting' ? 'Sending...' : 'Request callback'}
            </button>
          </div>
          {cbStatus === 'sent' && (
            <p className="mt-2 text-xs font-medium text-green-700">Callback request saved. Our team will reach out.</p>
          )}
          {cbStatus === 'error' && (
            <p className="mt-2 text-xs font-medium text-red-600">Could not submit callback request. Please retry.</p>
          )}
        </form>
      </section>

      <section id="owner-cta" className="lgh-container py-8">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-[var(--color-dark-panel)] p-6 text-white sm:flex-row sm:items-center md:p-10">
          <div>
            <h2 className="text-2xl font-bold">Own a property in Kerala?</h2>
            <p className="mt-1 text-sm text-white/80">
              List it with Let Get Home. Set your own hourly and daily rates, and see bookings and earnings in one place.
            </p>
          </div>
          <Link
            href="/owner"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg bg-[var(--color-brand-bright)] px-6 text-sm font-bold text-[var(--color-dark-panel)]"
          >
            List your property
          </Link>
        </div>
      </section>
    </>
  );
}
