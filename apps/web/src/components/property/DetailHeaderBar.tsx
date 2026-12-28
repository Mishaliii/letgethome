'use client';

import { ArrowLeft, ChevronRight, Copy, Mail, MapPin, PhoneCall, Share2, Star } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { PropertyDetailResponse } from '../../lib/api-client';
import { SaveStayButton } from '../shared/SaveStayButton';
import { useToast } from '../shared/ToastProvider';
import { useSupport } from '../support/SupportContext';

interface DetailHeaderBarProps {
  property: PropertyDetailResponse;
}

export function DetailHeaderBar({ property }: DetailHeaderBarProps) {
  const sp = useSearchParams();
  const toast = useToast();
  const { openCallbackModal } = useSupport();
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const backQs = sp.toString();
  const backHref = backQs ? `/stays?${backQs}` : '/stays';

  useEffect(() => {
    if (!shareOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setShareOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shareOpen]);

  async function copyLink() {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast?.showToast('Stay link copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const shareText = `${property.name} in ${property.area.name}, ${property.city.name} on Let Get Home`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
  const emailHref = `mailto:?subject=${encodeURIComponent(property.name)}&body=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={backHref}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--color-card-border)] bg-white px-3 text-xs font-bold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to results</span>
        </Link>

        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-ink-muted)]">
          <Link href="/" className="hover:text-[var(--color-brand-orange)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <Link href="/stays" className="hover:text-[var(--color-brand-orange)]">Kerala</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <Link href={`/stays?q=${encodeURIComponent(property.city.name)}`} className="hover:text-[var(--color-brand-orange)]">
            {property.city.name}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-semibold text-[var(--color-ink)]">{property.name}</span>
        </nav>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-xs font-bold uppercase text-[var(--color-brand-orange)]">
              {property.type}
            </span>
            {property.starClass !== null && property.starClass > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600" aria-label={`${property.starClass} star property`}>
                {Array.from({ length: property.starClass }).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                ))}
                <span>{property.starClass}-star</span>
              </span>
            )}
            {property.verified && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-card-border)] bg-white px-2.5 py-0.5 text-xs font-semibold">
                <img src="/brand/badge.png" alt="Verified property" className="h-4 w-4 object-contain" />
                Verified
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-[var(--color-ink)] sm:text-3xl">{property.name}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--color-ink-muted)]">
            <MapPin className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>{property.addressLine} — {property.area.name}, {property.city.name}</span>
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2">
          <SaveStayButton propertyId={property.id} />

          <div className="relative">
            <button
              type="button"
              onClick={() => setShareOpen((v) => !v)}
              aria-expanded={shareOpen}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-card-border)] bg-white px-3 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]"
            >
              <Share2 className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
              <span>Share</span>
            </button>

            {shareOpen && (
              <div className="absolute right-0 top-12 z-30 w-48 rounded-xl border border-[var(--color-card-border)] bg-white p-2 shadow-lg">
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]"
                >
                  <Copy className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                  <span>{copied ? 'Link copied!' : 'Copy link'}</span>
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-3 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]"
                >
                  <span>WhatsApp</span>
                </a>
                <a
                  href={emailHref}
                  className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-3 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]"
                >
                  <Mail className="h-3.5 w-3.5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                  <span>Email</span>
                </a>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              openCallbackModal({
                source: 'FOOTER',
                topic: `Callback enquiry for ${property.name} (${property.area.name})`,
                city: property.city.name,
              })
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-brand-orange)] bg-white px-3 text-xs font-bold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>Request callback</span>
          </button>
        </div>
      </div>
    </div>
  );
}
