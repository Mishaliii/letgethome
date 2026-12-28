'use client';

import type { BookingResponse } from '@letgethome/types';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { captureGuestId } from '../../lib/api-client';

interface CheckoutConfirmationCardProps {
  booking: BookingResponse;
  propertyName?: string;
  demoPaymentsEnabled: boolean;
  accessToken: string | null;
}

/** Post-payment booking confirmation card with demo notice and guest ID capture. */
export function CheckoutConfirmationCard({
  booking,
  propertyName,
  demoPaymentsEnabled,
  accessToken,
}: CheckoutConfirmationCardProps) {
  const [idType, setIdType] = useState('Aadhaar');
  const [idNumber, setIdNumber] = useState('');
  const [idSaved, setIdSaved] = useState(false);
  const [error, setError] = useState('');

  async function handleSaveGuestId(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    try {
      await captureGuestId(booking.id, { guestIdType: idType, guestIdNumber: idNumber }, accessToken);
      setIdSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save guest ID');
    }
  }

  return (
    <div className="lgh-container py-12">
      <div className="mx-auto max-w-xl rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8">
        <div className="flex items-center gap-2 text-green-700">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">Booking Confirmed</h1>
        </div>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          Reference: <strong className="text-[var(--color-ink)]">{booking.referenceCode}</strong> · Status:{' '}
          <strong>{booking.status}</strong>
        </p>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          {propertyName} · Paid ₹{(booking.totalAmountPaise / 100).toFixed(2)}
        </p>
        {demoPaymentsEnabled && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900" role="status">
            Test payment, no real money
          </div>
        )}

        <form onSubmit={handleSaveGuestId} className="mt-6 space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-sm font-bold text-[var(--color-ink)]">Guest ID details (after booking)</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={idType}
              onChange={(e) => setIdType(e.target.value)}
              aria-label="ID type"
              className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
            >
              <option value="Aadhaar">Aadhaar</option>
              <option value="Passport">Passport</option>
              <option value="Driving Licence">Driving Licence</option>
            </select>
            <input
              type="text"
              required
              minLength={4}
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="ID number"
              aria-label="ID number"
              className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={idSaved}
            className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {idSaved ? 'Guest ID saved' : 'Save ID details'}
          </button>
        </form>

        {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
        <Link href="/" className="mt-6 inline-block text-sm font-semibold text-[var(--color-brand-orange)] hover:underline">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
