'use client';

import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import { fetchOwnerProfile, updateOwnerProfile } from '../../../lib/owner-api';

export default function OwnerProfilePage() {
  const { accessToken, user, updateUser } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!accessToken || user?.role !== 'OWNER') return;
    setLoading(true);
    try {
      const p = await fetchOwnerProfile(accessToken);
      setName(p.name);
      setPhone(p.phone ?? '');
      setBusinessName(p.businessName);
      setAccountHolder(p.bankAccountJson?.accountHolder ?? '');
      setIfsc(p.bankAccountJson?.ifsc ?? '');
      setAccountNo(p.bankAccountJson?.maskedAccount ?? (p.bankAccountJson?.accountLast4 ? `••••••${p.bankAccountJson.accountLast4}` : ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load owner profile.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !user) return;
    setMsg('');
    setError('');
    if (name.trim().length < 2) {
      setError('Contact full name must be at least 2 characters.');
      return;
    }
    if (businessName.trim().length < 2) {
      setError('Business name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateOwnerProfile(
        {
          name: name.trim(),
          phone: phone.trim(),
          businessName: businessName.trim(),
          bankAccountJson: {
            accountHolder: accountHolder.trim(),
            ifsc: ifsc.trim().toUpperCase(),
            accountNumber: accountNo.trim(),
          },
        },
        accessToken,
      );
      setAccountNo(updated.bankAccountJson?.maskedAccount ?? (updated.bankAccountJson?.accountLast4 ? `••••••${updated.bankAccountJson.accountLast4}` : ''));
      updateUser({ ...user, name: updated.name, phone: updated.phone });
      setMsg('Partner profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save owner profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <OwnerShell
      allowPending
      title="Owner profile & bank payout details"
      subtitle="Update your name, business name, contact phone, and bank payout instructions."
    >
      <form noValidate onSubmit={handleSave} className="space-y-4 rounded-xl border border-[var(--color-card-border)] bg-white p-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{msg}</div>}
        {loading ? (
          <p className="text-sm text-[var(--color-ink-muted)]">Loading partner profile...</p>
        ) : (
          <>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="owner-profile-name" className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Contact full name
            </label>
            <input
              id="owner-profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contact full name"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="owner-profile-phone" className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Phone number
            </label>
            <input
              id="owner-profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="owner-profile-business" className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Business / Homestay name
            </label>
            <input
              id="owner-profile-business"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Business / Brand name"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
          </div>
        </div>

        <h2 className="pt-2 text-base font-bold text-[var(--color-ink)]">Bank payout details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="owner-bank-holder" className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Account holder name
            </label>
            <input
              id="owner-bank-holder"
              type="text"
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="Account holder name"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="owner-bank-ifsc" className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              IFSC code
            </label>
            <input
              id="owner-bank-ifsc"
              type="text"
              value={ifsc}
              onChange={(e) => setIfsc(e.target.value)}
              placeholder="IFSC code"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm uppercase"
            />
          </div>
          <div>
            <label htmlFor="owner-bank-account" className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
              Account number (masked on reload)
            </label>
            <input
              id="owner-bank-account"
              type="text"
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value)}
              placeholder="Enter account number"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
          </div>
        </div>

        <button type="submit" disabled={saving} className="min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-6 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? 'Saving...' : 'Save owner profile'}
        </button>
          </>
        )}
      </form>
    </OwnerShell>
  );
}
