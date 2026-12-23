'use client';

import type { ReferralMeResponse, RewardsMeResponse } from '@letgethome/types';
import { Award, Check, Copy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AccountShell } from '../../components/account/AccountShell';
import { fetchMyReferrals, fetchMyRewards } from '../../lib/account-api';
import { useAuth } from '../../lib/auth-store';

export default function RewardsPage() {
  const { accessToken } = useAuth();
  const [rewards, setRewards] = useState<RewardsMeResponse | null>(null);
  const [referrals, setReferrals] = useState<ReferralMeResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRewards = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [rw, rf] = await Promise.all([fetchMyRewards(accessToken), fetchMyReferrals(accessToken)]);
      setRewards(rw);
      setReferrals(rf);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load rewards.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadRewards();
  }, [loadRewards]);

  async function copyReferralLink() {
    if (!referrals?.referralCode) return;
    const url = `${window.location.origin}/signin?mode=signup&ref=${encodeURIComponent(referrals.referralCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  const remaining =
    rewards?.nextTierMinBookings !== null && rewards?.nextTierMinBookings !== undefined
      ? Math.max(0, rewards.nextTierMinBookings - rewards.completedBookings)
      : 0;
  const pct =
    rewards?.nextTierMinBookings && rewards.nextTierMinBookings > 0
      ? Math.min(100, Math.round((rewards.completedBookings / rewards.nextTierMinBookings) * 100))
      : 100;

  return (
    <AccountShell title="Rewards & referrals" subtitle="Earn cashback on completed stays and wallet bonuses for friend invites.">
      <div className="space-y-6">
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadRewards()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
          <div className="flex items-center gap-2 text-[var(--color-brand-orange)]">
            <Award className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-bold uppercase">Current tier</span>
          </div>
          <h2 className="mt-2 text-2xl font-extrabold text-[var(--color-ink)]">
            {loading ? '...' : rewards?.tierName ?? 'Silver'}
          </h2>
          <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
            Cashback rate: <strong>{rewards ? `${(rewards.cashbackBps / 100).toFixed(1)}%` : '2.0%'}</strong> per completed stay · Completed stays: <strong>{rewards?.completedBookings ?? 0}</strong>
          </p>

          <div className="mt-4">
            <div className="h-3 w-full overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-[var(--color-brand-orange)] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
              {rewards?.nextTierName
                ? `${remaining} more completed ${remaining === 1 ? 'stay' : 'stays'} to unlock ${rewards.nextTierName}.`
                : 'You are at the highest reward tier.'}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--color-ink)]">Your referrals</h2>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Referral code: <strong>{referrals?.referralCode ?? '...'}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyReferralLink()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--color-dark-panel)] px-4 text-xs font-semibold text-white"
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              <span>{copied ? 'Link copied' : 'Copy invite link'}</span>
            </button>
          </div>

          {!referrals || referrals.referrals.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-muted)]">No friend referrals recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {referrals.referrals.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-divider)] px-4 py-3 text-sm"
                >
                  <span className="font-semibold">{r.status}</span>
                  <span className="font-bold text-[var(--color-brand-orange)]">₹{Math.round(r.rewardPaise / 100)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AccountShell>
  );
}
