'use client';

import type { AdminBookingListItem, AdminPaymentLedgerItem, AdminPropertyListItem } from '@letgethome/types';
import { RatePlanType } from '@letgethome/types';
import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminPaymentsLedgerSection } from '../../../components/admin/AdminPaymentsLedgerSection';
import { AdminShell } from '../../../components/admin/AdminShell';
import { ConfirmActionModal, type ConfirmActionConfig } from '../../../components/admin/ConfirmActionModal';
import { createAdminManualBooking, fetchAdminProperties, issueAdminRefund } from '../../../lib/admin-api';
import {
  cancelAdminBooking,
  fetchAdminBookingsFiltered,
  fetchAdminPaymentsLedger,
  markAdminBookingNoShow,
} from '../../../lib/admin-control-api';
import { downloadCsvFile } from '../../../lib/admin-csv';
import { useAuth } from '../../../lib/auth-store';

export default function AdminBookingsPage() {
  const { accessToken, user } = useAuth();
  const [bookings, setBookings] = useState<AdminBookingListItem[]>([]);
  const [ledger, setLedger] = useState<AdminPaymentLedgerItem[]>([]);
  const [properties, setProperties] = useState<AdminPropertyListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [qFilter, setQFilter] = useState('');
  const [fromFilter, setFromFilter] = useState('');
  const [toFilter, setToFilter] = useState('');

  const [guestEmail, setGuestEmail] = useState('guest@letgethome.com');
  const [selectedPropId, setSelectedPropId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('10:00');
  const [checkOutDate, setCheckOutDate] = useState(() => new Date(Date.now() + 31 * 86_400_000).toISOString().slice(0, 10));

  const [refundBookingId, setRefundBookingId] = useState('');
  const [refundInr, setRefundInr] = useState('200');
  const [refundTo, setRefundTo] = useState<'ORIGINAL' | 'WALLET'>('ORIGINAL');
  const [refundReason, setRefundReason] = useState('Admin service adjustment');
  const [confirmCfg, setConfirmCfg] = useState<ConfirmActionConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      const [bList, lList, pList] = await Promise.all([
        fetchAdminBookingsFiltered({ status: statusFilter || undefined, q: qFilter || undefined, from: fromFilter || undefined, to: toFilter || undefined }, accessToken),
        fetchAdminPaymentsLedger({}, accessToken),
        fetchAdminProperties(accessToken),
      ]);
      setBookings(bList);
      setLedger(lList);
      const activeProps = pList.filter((p) => p.status === 'ACTIVE' && p.rooms.length > 0);
      setProperties(activeProps);
      if (!selectedPropId && activeProps[0]) {
        setSelectedPropId(activeProps[0].id);
        const firstRoom = activeProps[0].rooms[0];
        if (firstRoom) {
          setSelectedRoomId(firstRoom.id);
          setSelectedPlanId(firstRoom.ratePlans[0]?.id ?? '');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bookings.');
    }
  }, [accessToken, fromFilter, qFilter, selectedPropId, statusFilter, toFilter, user?.role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const currentProp = properties.find((p) => p.id === selectedPropId) ?? properties[0];
  const currentRoom = currentProp?.rooms.find((r) => r.id === selectedRoomId) ?? currentProp?.rooms[0];
  const currentPlan = currentRoom?.ratePlans.find((rp) => rp.id === selectedPlanId) ?? currentRoom?.ratePlans[0];

  async function handleManualBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !currentRoom || !currentPlan) return;
    setError('');
    setMsg('');
    try {
      await createAdminManualBooking(
        {
          guestEmail: guestEmail.trim(),
          roomId: currentRoom.id,
          ratePlanId: currentPlan.id,
          type: currentPlan.type,
          ...(currentPlan.type === RatePlanType.HOURLY
            ? { startAt: new Date(`${startDate}T${startTime}:00+05:30`).toISOString(), hours: currentPlan.slotHours ?? 3 }
            : { checkInDate: startDate, checkOutDate }),
        },
        accessToken,
      );
      setMsg('Manual booking created and confirmed.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create manual booking.');
    }
  }

  function exportBookingsCsv() {
    downloadCsvFile(
      'letgethome-bookings.csv',
      ['Ref', 'Property', 'Room', 'GuestEmail', 'Type', 'StartAt', 'EndAt', 'AmountINR', 'Status'],
      bookings.map((b) => [
        b.referenceCode,
        b.room.property.name,
        b.room.name,
        b.guest.email,
        b.bookingType,
        b.startAt,
        b.endAt,
        (b.totalAmountPaise / 100).toFixed(2),
        b.status,
      ]),
    );
  }

  return (
    <AdminShell title="Bookings, manual desk & ledger" subtitle="Filter stays, record walk-in bookings, cancel/mark no-show, issue refunds, and inspect payment ledger.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <form onSubmit={handleManualBooking} className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
          <h2 className="text-base font-bold text-[var(--color-ink)]">Create manual booking</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input type="email" required value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="Registered guest email" className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            <select value={currentProp?.id ?? ''} onChange={(e) => { const next = properties.find((p) => p.id === e.target.value); setSelectedPropId(e.target.value); setSelectedRoomId(next?.rooms[0]?.id ?? ''); setSelectedPlanId(next?.rooms[0]?.ratePlans[0]?.id ?? ''); }} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs">
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select value={currentPlan?.id ?? ''} onChange={(e) => setSelectedPlanId(e.target.value)} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs">
              {currentRoom?.ratePlans.map((rp) => (
                <option key={rp.id} value={rp.id}>{currentRoom.name} · {rp.type} {rp.slotHours ? `${rp.slotHours}h` : 'Night'} (₹{Math.round(rp.pricePaise / 100)})</option>
              ))}
            </select>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            {currentPlan?.type === RatePlanType.HOURLY ? (
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            ) : (
              <input type="date" value={checkOutDate} onChange={(e) => setCheckOutDate(e.target.value)} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            )}
            <button type="submit" className="min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white">Confirm manual booking</button>
          </div>
        </form>

        {refundBookingId && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmCfg({
                title: 'Confirm manual refund',
                description: `Process a ₹${refundInr} refund to ${refundTo} and cancel booking?`,
                confirmLabel: 'Process refund',
                onConfirm: async () => {
                  await issueAdminRefund(refundBookingId, { amountPaise: Math.round(Number(refundInr) * 100), refundTo, reason: refundReason.trim(), cancelBooking: true }, accessToken!);
                  setMsg('Refund processed and booking cancelled.');
                  setRefundBookingId('');
                  await loadData();
                },
              });
            }}
            className="space-y-3 rounded-xl border border-red-300 bg-white p-5"
          >
            <h2 className="text-sm font-bold text-red-700">Issue refund &amp; cancel booking</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input type="number" min={1} value={refundInr} onChange={(e) => setRefundInr(e.target.value)} placeholder="Amount (INR)" className="min-h-[40px] rounded-lg border px-3 text-xs" />
              <select value={refundTo} onChange={(e) => setRefundTo(e.target.value as 'ORIGINAL' | 'WALLET')} className="min-h-[40px] rounded-lg border bg-white px-2 text-xs">
                <option value="ORIGINAL">Original payment method</option>
                <option value="WALLET">Guest wallet credit</option>
              </select>
              <input type="text" required value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Refund reason" className="min-h-[40px] rounded-lg border px-3 text-xs" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="min-h-[38px] rounded-lg bg-red-700 px-4 text-xs font-bold text-white">Review refund</button>
              <button type="button" onClick={() => setRefundBookingId('')} className="min-h-[38px] rounded-lg border px-3 text-xs">Cancel</button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">All bookings ({bookings.length})</h2>
            <div className="flex flex-wrap items-center gap-2">
              <input type="search" value={qFilter} onChange={(e) => setQFilter(e.target.value)} placeholder="Search ref, guest, stay" className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs" />
              <input type="date" aria-label="From date" value={fromFilter} onChange={(e) => setFromFilter(e.target.value)} className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2 text-xs" />
              <input type="date" aria-label="To date" value={toFilter} onChange={(e) => setToFilter(e.target.value)} className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2 text-xs" />
              <select aria-label="Filter booking status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs">
                <option value="">All statuses</option>
                <option value="HELD">HELD</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="NO_SHOW">NO_SHOW</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
              <button type="button" onClick={exportBookingsCsv} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {bookings.map((b) => (
            <article key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-white p-4 text-xs">
              <div>
                <p className="font-bold text-[var(--color-ink)]">{b.referenceCode} · {b.room.property.name} ({b.room.name})</p>
                <p className="text-[var(--color-ink-muted)]">{b.guest.email} · {b.bookingType} · ₹{Math.round(b.totalAmountPaise / 100)} · {b.status}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {b.status === 'CONFIRMED' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmCfg({ title: `Mark ${b.referenceCode} NO_SHOW`, description: 'Record that the guest did not arrive.', confirmLabel: 'Mark no-show', requireReason: false, onConfirm: async () => { await markAdminBookingNoShow(b.id, undefined, accessToken!); setMsg(`Marked ${b.referenceCode} NO_SHOW.`); await loadData(); } })}
                      className="min-h-[34px] rounded-lg border border-amber-400 px-3 font-semibold text-amber-900"
                    >
                      No-show
                    </button>
                    <button type="button" onClick={() => { setRefundBookingId(b.id); setRefundInr(String(Math.round(b.totalAmountPaise / 100))); }} className="min-h-[34px] rounded-lg border border-red-300 px-3 font-semibold text-red-700">
                      Refund / Cancel
                    </button>
                  </>
                )}
                {(b.status === 'HELD' || b.status === 'CONFIRMED') && (
                  <button
                    type="button"
                    onClick={() => setConfirmCfg({ title: `Cancel booking ${b.referenceCode}`, description: 'Cancel this reservation immediately without issuing an automatic refund.', confirmLabel: 'Cancel booking', requireReason: true, onConfirm: async (reason) => { await cancelAdminBooking(b.id, reason, accessToken!); setMsg(`Cancelled ${b.referenceCode}.`); await loadData(); } })}
                    className="min-h-[34px] rounded-lg border border-red-300 px-3 font-semibold text-red-700"
                  >
                    Cancel stay
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>

        <AdminPaymentsLedgerSection
          items={ledger}
          onFilterChange={(f) => {
            if (!accessToken) return;
            void fetchAdminPaymentsLedger(f, accessToken).then(setLedger).catch((e) => setError(e instanceof Error ? e.message : 'Unable to filter ledger.'));
          }}
        />
      </div>

      <ConfirmActionModal config={confirmCfg} onClose={() => setConfirmCfg(null)} />
    </AdminShell>
  );
}
