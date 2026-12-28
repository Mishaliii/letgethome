'use client';

import { Check, Copy } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AccountShell } from '../../components/account/AccountShell';
import { PasswordSecurityCard } from '../../components/account/PasswordSecurityCard';
import {
  applyReferralCode,
  fetchMyProfile,
  fetchMyReferrals,
  updateMyProfile,
} from '../../lib/account-api';
import { fetchWallet } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

export default function AccountProfilePage() {
  const { accessToken, user, updateUser } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [walletPaise, setWalletPaise] = useState<number | null>(null);
  const [applyCode, setApplyCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [refMsg, setRefMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAccount = useCallback(async () => {
    if (!accessToken) return;
    setError('');
    try {
      const [profile, refRes, walletRes] = await Promise.all([
        fetchMyProfile(accessToken),
        fetchMyReferrals(accessToken),
        fetchWallet(accessToken),
      ]);
      updateUser(profile);
      setName(profile.name);
      setPhone(profile.phone ?? '');
      setReferralCode(refRes.referralCode || profile.referralCode || '');
      setWalletPaise(walletRes.balancePaise);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your profile.');
    }
  }, [accessToken, updateUser]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone ?? '');
    }
    void loadAccount();
  }, [loadAccount, user]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setSaveMsg('');
    setError('');
    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateMyProfile({ name: name.trim(), phone }, accessToken);
      updateUser(updated);
      setSaveMsg('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleApplyReferral(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !applyCode.trim()) return;
    setRefMsg('');
    try {
      await applyReferralCode(applyCode.trim(), accessToken);
      setRefMsg('Referral applied! Both accounts earn wallet credit after your first completed stay.');
      setApplyCode('');
    } catch (err) {
      setRefMsg(err instanceof Error ? err.message : 'Unable to apply referral code.');
    }
  }

  async function copyReferralLink() {
    if (!referralCode) return;
    const url = `${window.location.origin}/signin?mode=signup&ref=${encodeURIComponent(referralCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  const shareUrl =
    typeof window !== 'undefined' && referralCode
      ? `${window.location.origin}/signin?mode=signup&ref=${encodeURIComponent(referralCode)}`
      : `/signin?mode=signup&ref=${encodeURIComponent(referralCode)}`;

  return (
    <AccountShell title="My account" subtitle="Manage your profile details, wallet balance, and referral code.">
      <div className="space-y-6">
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadAccount()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link href="/bookings" className="rounded-xl border border-[var(--color-card-border)] bg-white p-4 hover:border-[var(--color-brand-orange)]">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Bookings</p>
            <p className="mt-1 text-lg font-extrabold text-[var(--color-ink)]">View trips &amp; invoices</p>
          </Link>
          <Link href="/wallet" className="rounded-xl border border-[var(--color-card-border)] bg-white p-4 hover:border-[var(--color-brand-orange)]">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Wallet credit</p>
            <p className="mt-1 text-lg font-extrabold text-[var(--color-brand-orange)]">
              {walletPaise !== null ? `₹${(walletPaise / 100).toFixed(2)}` : 'View balance'}
            </p>
          </Link>
          <Link href="/rewards" className="rounded-xl border border-[var(--color-card-border)] bg-white p-4 hover:border-[var(--color-brand-orange)]">
            <p className="text-xs font-semibold text-[var(--color-ink-muted)]">Rewards</p>
            <p className="mt-1 text-lg font-extrabold text-[var(--color-ink)]">Tier &amp; cashback</p>
          </Link>
        </div>

        <form noValidate onSubmit={handleSaveProfile} className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 space-y-4">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Profile details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-email" className="text-xs font-semibold text-[var(--color-ink-muted)]">
                Email
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={user?.email ?? ''}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-divider)] bg-[var(--color-cream-page)] px-3 text-sm text-[var(--color-ink-muted)]"
              />
            </div>
            <div>
              <label htmlFor="profile-name" className="text-xs font-semibold text-[var(--color-ink-muted)]">
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="text-xs font-semibold text-[var(--color-ink-muted)]">
                Phone number
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
            {saveMsg && <span className="text-xs font-semibold text-green-700">{saveMsg}</span>}
          </div>
        </form>

        <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Refer a friend</h2>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Share your personal invite link. When your friend completes their first stay, both accounts receive wallet credit.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-lg border border-[var(--color-card-border)] bg-white px-3 py-2 text-sm font-bold text-[var(--color-brand-orange)]">
              {referralCode || 'Loading...'}
            </code>
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Referral invite link"
              className="min-h-[40px] flex-1 rounded-lg border border-[var(--color-card-border)] bg-white px-3 text-xs text-[var(--color-ink-muted)]"
            />
            <button
              type="button"
              onClick={() => void copyReferralLink()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--color-dark-panel)] px-4 text-xs font-semibold text-white"
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy link'}</span>
            </button>
          </div>

          <form onSubmit={handleApplyReferral} className="flex flex-wrap gap-2 pt-2">
            <input
              type="text"
              value={applyCode}
              onChange={(e) => setApplyCode(e.target.value)}
              placeholder="Have a friend's code?"
              aria-label="Apply referral code"
              className="min-h-[42px] flex-1 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm uppercase"
            />
            <button
              type="submit"
              className="min-h-[42px] rounded-lg border border-[var(--color-brand-orange)] bg-white px-4 text-sm font-semibold text-[var(--color-brand-orange)]"
            >
              Apply code
            </button>
          </form>
          {refMsg && <p className="text-xs font-medium text-[var(--color-ink)]">{refMsg}</p>}
        </div>

        <PasswordSecurityCard />
      </div>
    </AccountShell>
  );
}
