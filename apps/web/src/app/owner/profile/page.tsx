'use client';

import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import { fetchOwnerProfile, updateOwnerProfile } from '../../../lib/owner-api';

export default function OwnerProfilePage() {
  const { accessToken, user } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!accessToken || user?.role !== 'OWNER') return;
    try {
      const p = await fetchOwnerProfile(accessToken);
      setName(p.name);
      setPhone(p.phone ?? '');
      setBusinessName(p.businessName);
      setAccountHolder(p.bankAccountJson?.accountHolder ?? '');
      setIfsc(p.bankAccountJson?.ifsc ?? '');
      setAccountNo(p.bankAccountJson?.accountLast4 ?? p.bankAccountJson?.accountNumber ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load owner profile.');
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await updateOwnerProfile(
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
      subtitle="Update your business name, contact phone, and bank payout instructions."
    >
      <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[var(--color-card-border)] bg-white p-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{msg}</div>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input type="text" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Contact full name" aria-label="Contact full name" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm" />
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" aria-label="Phone number" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm" />
          <input type="text" required minLength={2} value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Business / Brand name" aria-label="Business name" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm sm:col-span-2" />
        </div>

        <h2 className="pt-2 text-base font-bold text-[var(--color-ink)]">Bank payout details</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <input type="text" value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} placeholder="Account holder name" aria-label="Account holder name" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm" />
          <input type="text" value={ifsc} onChange={(e) => setIfsc(e.target.value)} placeholder="IFSC code" aria-label="IFSC code" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm uppercase" />
          <input type="text" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} placeholder="Account number" aria-label="Account number" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm" />
        </div>

        <button type="submit" disabled={saving} className="min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-6 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? 'Saving...' : 'Save owner profile'}
        </button>
      </form>
    </OwnerShell>
  );
}
