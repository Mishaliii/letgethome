import { CalendarX, Clock, Headset, Lock, ShieldCheck, Tag, Zap, type LucideIcon } from 'lucide-react';
import { TRUST_STRIP_ITEMS } from '../../config/home-placeholders';
import type { ActiveCouponItem } from '../../lib/api-client';

const TRUST_ICONS: Record<(typeof TRUST_STRIP_ITEMS)[number]['id'], LucideIcon> = {
  'hourly-daily': Clock,
  verified: ShieldCheck,
  instant: Zap,
  secure: Lock,
  cancellation: CalendarX,
  support: Headset,
};

interface TrustOffersProps {
  coupons: ActiveCouponItem[];
  couponsLoading: boolean;
  couponsError: boolean;
}

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export function TrustOffersSection({ coupons, couponsLoading, couponsError }: TrustOffersProps) {
  return (
    <>
      <section id="trust" className="lgh-container py-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {TRUST_STRIP_ITEMS.map((item) => {
            const Icon = TRUST_ICONS[item.id];
            return (
              <div key={item.id} className="flex flex-col items-center text-center" data-trust-item={item.id}>
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-cream-chip)] text-[var(--color-brand-orange)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-xs font-medium text-[var(--color-ink)] sm:text-sm">{item.label}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="offers-strip" className="lgh-container pb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Offers &amp; Coupons</h2>
          <span className="text-xs text-[var(--color-ink-muted)]">Apply at checkout</span>
        </div>

        {couponsLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading active coupons">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)]"
              />
            ))}
          </div>
        ) : couponsError ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4 text-sm text-[var(--color-ink-muted)]">
            Unable to load offers right now.
          </div>
        ) : coupons.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--color-offer-border)] bg-[var(--color-offer-fill)] p-4 text-sm text-[var(--color-ink-muted)]">
            No active coupon codes at the moment. Check back soon for seasonal offers.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((c) => {
              const isSample = c.code.startsWith('SAMPLE');
              return (
                <div
                  key={c.id}
                  className="flex min-h-[80px] items-center justify-between rounded-xl border border-dashed border-[var(--color-offer-border)] bg-[var(--color-offer-fill)] p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-[var(--color-brand-orange)]">{c.code}</p>
                      {SHOW_TODO && isSample && (
                        <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-ink-muted)]">
                          Sample (TODO-confirm)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      {c.discountType === 'PERCENT' ? `${c.value}% off` : `₹${Math.round(c.value / 100)} off`}
                    </p>
                  </div>
                  <Tag className="h-5 w-5 text-[var(--color-brand-orange)]" aria-hidden="true" />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
