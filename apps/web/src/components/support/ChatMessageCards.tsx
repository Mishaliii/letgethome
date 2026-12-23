'use client';

import type { ChatCard } from '@letgethome/types';
import { PhoneCall } from 'lucide-react';
import Link from 'next/link';

interface ChatMessageCardsProps {
  cards: ChatCard[];
  escalationOffered: boolean;
  onTalkToPerson: () => void;
  onNavigate?: () => void;
}

export function ChatMessageCards({
  cards,
  escalationOffered,
  onTalkToPerson,
  onNavigate,
}: ChatMessageCardsProps) {
  if (cards.length === 0 && !escalationOffered) return null;

  return (
    <div className="mt-2 space-y-2">
      {cards.map((card, idx) => {
        if (card.type === 'callback') {
          return (
            <div
              key={`${card.type}-${idx}`}
              className="rounded-lg border border-[#E8B36A] bg-[var(--color-offer-fill)] p-3"
            >
              <p className="text-xs font-bold text-[var(--color-ink)]">{card.title}</p>
              {card.subtitle && (
                <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">{card.subtitle}</p>
              )}
              <button
                type="button"
                onClick={onTalkToPerson}
                className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--color-brand-orange)] px-3 text-xs font-semibold text-white"
              >
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Talk to a person</span>
              </button>
            </div>
          );
        }

        const safeHref = card.href && card.href.startsWith('/') ? card.href : null;
        return (
          <div
            key={`${card.type}-${idx}`}
            className="rounded-lg border border-[var(--color-card-border)] bg-white p-3"
          >
            <p className="text-xs font-bold text-[var(--color-ink)]">{card.title}</p>
            {card.subtitle && (
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">{card.subtitle}</p>
            )}
            {safeHref && (
              <Link
                href={safeHref}
                onClick={onNavigate}
                className="mt-2 inline-block text-xs font-semibold text-[var(--color-brand-orange)] underline"
              >
                View details →
              </Link>
            )}
          </div>
        );
      })}

      {escalationOffered && !cards.some((c) => c.type === 'callback') && (
        <button
          type="button"
          onClick={onTalkToPerson}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--color-dark-panel)] px-3 text-xs font-semibold text-white"
        >
          <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Talk to a person</span>
        </button>
      )}
    </div>
  );
}
