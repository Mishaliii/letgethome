'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { PropertyDetailResponse } from '../../lib/api-client';
import { CompactStayCard } from '../shared/CompactStayCard';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

interface FaqAndMoreSectionProps {
  property: PropertyDetailResponse;
}

export function FaqAndMoreSection({ property }: FaqAndMoreSectionProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(property.faqs[0]?.id ?? 'std-checkin');

  const standardFaqs = [
    {
      id: 'std-checkin',
      question: 'What are the standard check-in and check-out times?',
      answer: `Standard daily check-in is from ${property.checkinTime ?? '12:00'} and check-out is until ${property.checkoutTime ?? '11:00'}. Hourly slots follow your selected start time.`,
    },
    {
      id: 'std-breakfast',
      question: 'Is breakfast available at this stay?',
      answer:
        property.breakfastPricePaise !== null
          ? `Breakfast can be added at ₹${Math.round(property.breakfastPricePaise / 100)} per guest.${SHOW_TODO ? ' (TODO-confirm)' : ''}`
          : property.amenities.some((a) => a.amenity.code.includes('breakfast'))
            ? 'Breakfast options are listed under property amenities.'
            : 'Meals are not bundled automatically; nearby dining options are available.',
    },
    {
      id: 'std-cancel',
      question: 'How does cancellation work?',
      answer: `Bookings follow platform policy: hourly slots are refundable before cutoff, and daily bookings up to check-in cutoff.${SHOW_TODO ? ' (TODO-confirm policy window)' : ''}`,
    },
    {
      id: 'std-parking',
      question: 'Is parking available?',
      answer: property.amenities.some((a) => a.amenity.code.includes('parking'))
        ? 'Yes, on-site parking is listed in the property facilities.'
        : 'Please request a callback or contact the host team to confirm street/nearby parking availability.',
    },
  ];

  const allFaqs = [...property.faqs, ...standardFaqs];
  const hasMoreAbout =
    property.yearOpened !== null ||
    property.totalRooms !== null ||
    property.languagesSpoken.length > 0 ||
    property.areaSqft > 0;

  return (
    <div className="space-y-8">
      <section id="faq" className="scroll-mt-36 rounded-2xl border border-[var(--color-card-border)] bg-white p-5">
        <h2 className="text-lg font-bold text-[var(--color-ink)]">
          Frequently asked questions{SHOW_TODO ? ' (TODO-confirm)' : ''}
        </h2>
        <div className="mt-3 divide-y divide-[var(--color-divider)]">
          {allFaqs.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div key={faq.id} className="py-2.5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="flex min-h-[40px] w-full items-center justify-between gap-3 text-left text-sm font-semibold text-[var(--color-ink)]"
                >
                  <span>{faq.question}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-ink-muted)]" aria-hidden="true" />
                  )}
                </button>
                {isOpen && <p className="mt-1.5 pb-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">{faq.answer}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {hasMoreAbout && (
        <section className="rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">More about this property</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            {property.yearOpened !== null && (
              <div className="rounded-xl bg-white p-3">
                <p className="text-[var(--color-ink-muted)]">Year opened</p>
                <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.yearOpened}</p>
              </div>
            )}
            {property.totalRooms !== null && (
              <div className="rounded-xl bg-white p-3">
                <p className="text-[var(--color-ink-muted)]">Total rooms</p>
                <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.totalRooms}</p>
              </div>
            )}
            <div className="rounded-xl bg-white p-3">
              <p className="text-[var(--color-ink-muted)]">Property size</p>
              <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.areaSqft} sq ft</p>
            </div>
            {property.languagesSpoken.length > 0 && (
              <div className="rounded-xl bg-white p-3">
                <p className="text-[var(--color-ink-muted)]">Languages spoken</p>
                <p className="mt-0.5 font-bold text-[var(--color-ink)]">{property.languagesSpoken.join(', ')}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {property.otherOwnerProperties.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-[var(--color-ink)]">
            Other properties from {property.hostCard.ownerName}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {property.otherOwnerProperties.map((item) => (
              <CompactStayCard key={item.id} stay={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
