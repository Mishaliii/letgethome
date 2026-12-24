'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { PropertyDetailResponse } from '../../lib/api-client';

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

  return (
    <div className="divide-y divide-[var(--color-divider)]">
      {allFaqs.map((faq) => {
        const isOpen = openFaqId === faq.id;
        return (
          <div key={faq.id} className="py-2.5 first:pt-0 last:pb-0">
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
  );
}
