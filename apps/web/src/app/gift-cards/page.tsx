'use client';

import { GiftCardStatus, type GiftCardResponse } from '@letgethome/types';
import { Gift } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AccountShell } from '../../components/account/AccountShell';
import {
  fetchMyGiftCards,
  mockActivateGiftCard,
  purchaseGiftCard,
  redeemGiftCard,
} from '../../lib/account-api';
import { useAuth } from '../../lib/auth-store';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export default function GiftCardsPage() {
  const { accessToken, user } = useAuth();
  const [cards, setCards] = useState<GiftCardResponse[]>([]);
  const [amountInr, setAmountInr] = useState('1000');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [createdCard, setCreatedCard] = useState<GiftCardResponse | null>(null);
  const [redeemCode, setRedeemCode] = useState('');
  const [redeemMsg, setRedeemMsg] = useState('');
  const [buyMsg, setBuyMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadCards = useCallback(async () => {
    if (!accessToken) return;
    try {
      setCards(await fetchMyGiftCards(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load gift cards.');
    }
  }, [accessToken]);

  useEffect(() => {
    if (user && !recipientEmail) setRecipientEmail(user.email);
    void loadCards();
  }, [loadCards, recipientEmail, user]);

  async function handlePurchase(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    setBuyMsg('');
    setBusy(true);
    try {
      const amountPaise = Math.max(10000, Math.round(Number(amountInr) * 100));
      const card = await purchaseGiftCard({ amountPaise, recipientEmail }, accessToken);
      setCreatedCard(card);
      setBuyMsg(`Gift card ${card.code} created (${card.status}).`);
      await loadCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to purchase gift card.');
    } finally {
      setBusy(false);
    }
  }

  async function handleMockActivate(cardId: string) {
    setError('');
    setBusy(true);
    try {
      const activated = await mockActivateGiftCard(cardId);
      setCreatedCard((prev) => (prev && prev.id === cardId ? { ...prev, status: GiftCardStatus.ACTIVE } : prev));
      setRedeemCode(activated.code);
      setBuyMsg(`Gift card ${activated.code} is now ACTIVE and ready to redeem.`);
      await loadCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mock activation failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    setRedeemMsg('');
    setBusy(true);
    try {
      const res = await redeemGiftCard(redeemCode.trim(), accessToken);
      setRedeemMsg(`Added ₹${(res.amountPaise / 100).toFixed(2)} to wallet. New balance: ₹${(res.balancePaise / 100).toFixed(2)}.`);
      setRedeemCode('');
      await loadCards();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to redeem gift card.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell title="Gift cards" subtitle="Send a stay gift card or redeem a code directly into your wallet credit.">
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <form onSubmit={handlePurchase} className="space-y-4 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
            <div className="flex items-center gap-2 text-[var(--color-brand-orange)]">
              <Gift className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Buy a gift card</h2>
            </div>
            <div>
              <label htmlFor="gc-amount" className="text-xs font-semibold text-[var(--color-ink-muted)]">
                Amount (INR, minimum ₹100)
              </label>
              <input
                id="gc-amount"
                type="number"
                min={100}
                step={50}
                required
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="gc-email" className="text-xs font-semibold text-[var(--color-ink-muted)]">
                Recipient email
              </label>
              <input
                id="gc-email"
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
            </div>
            {SHOW_TODO && (
              <p className="text-[11px] text-[var(--color-ink-muted)]">
                TODO-confirm: Fixed denominations &amp; expiry rules pending lead confirmation.
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-semibold text-white disabled:opacity-60"
            >
              Purchase gift card
            </button>

            {buyMsg && <p className="text-xs font-medium text-[var(--color-ink)]">{buyMsg}</p>}
            {createdCard?.mockSuccessUrl && createdCard.status === 'PENDING_PAYMENT' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMockActivate(createdCard.id)}
                className="min-h-[42px] w-full rounded-lg bg-[var(--color-dark-panel)] text-xs font-semibold text-white"
              >
                Complete Mock Payment &amp; Activate
              </button>
            )}
          </form>

          <form onSubmit={handleRedeem} className="space-y-4 rounded-xl border border-[var(--color-card-border)] bg-white p-6">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">Redeem gift card</h2>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Enter your gift card code to add stay credit to your wallet.
            </p>
            <div>
              <label htmlFor="gc-redeem-code" className="text-xs font-semibold text-[var(--color-ink-muted)]">
                Gift card code
              </label>
              <input
                id="gc-redeem-code"
                type="text"
                required
                minLength={4}
                value={redeemCode}
                onChange={(e) => setRedeemCode(e.target.value)}
                placeholder="LGHGC-XXXXXXXX"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] w-full rounded-lg bg-[var(--color-dark-panel)] text-sm font-semibold text-white disabled:opacity-60"
            >
              Redeem to wallet
            </button>
            {redeemMsg && (
              <div className="space-y-1 text-xs font-semibold text-green-700">
                <p>{redeemMsg}</p>
                <Link href="/wallet" className="inline-block underline">
                  View wallet balance →
                </Link>
              </div>
            )}
          </form>
        </div>

        <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6">
          <h2 className="text-base font-bold text-[var(--color-ink)]">My gift cards</h2>
          {cards.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">No gift cards purchased or redeemed yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {cards.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-divider)] px-4 py-3 text-sm"
                >
                  <div>
                    <code className="font-bold text-[var(--color-brand-orange)]">{c.code}</code>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      For {c.recipientEmail} · Expires {new Date(c.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">₹{Math.round(c.amountPaise / 100)}</p>
                    <span className="text-xs font-semibold text-[var(--color-ink-muted)]">{c.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AccountShell>
  );
}
