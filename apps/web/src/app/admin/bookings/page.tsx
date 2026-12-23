'use client';

import type { AdminBookingListItem, AdminPropertyListItem } from '@letgethome/types';
import { RatePlanType } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import {
  createAdminManualBooking,
  fetchAdminBookings,
  fetchAdminProperties,
  issueAdminRefund,
} from '../../../lib/admin-api';
import { useAuth } from '../../../lib/auth-store';

export default function AdminBookingsPage() {
  const { accessToken, user } = useAuth();
  const [bookings, setBookings] = useState<AdminBookingListItem[]>([]);
  const [properties, setProperties] = useState<AdminPropertyListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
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
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      const [bList, pList] = await Promise.all([
        fetchAdminBookings(accessToken, statusFilter || undefined),
        fetchAdminProperties(accessToken),
      ]);
      setBookings(bList);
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
  }, [accessToken, selectedPropId, statusFilter, user?.role]);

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

  async function handleRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !refundBookingId) return;
    setError('');
    setMsg('');
    try {
      await issueAdminRefund(
        refundBookingId,
        {
          amountPaise: Math.round(Number(refundInr) * 100),
          refundTo,
          reason: refundReason.trim(),
          cancelBooking: true,
        },
        accessToken,
      );
      setMsg('Refund processed and booking cancelled.');
      setRefundBookingId('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refund failed.');
    }
  }

  return (
    <AdminShell title="Bookings, manual desk & refunds" subtitle="Inspect all bookings, create walk-in manual bookings, and issue refunds.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <form onSubmit={handleManualBooking} className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
          <h2 className="text-base font-bold text-[var(--color-ink)]">Create manual booking</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input type="email" required value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="Registered guest email" className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            <select
              value={currentProp?.id ?? ''}
              onChange={(e) => {
                const next = properties.find((p) => p.id === e.target.value);
                setSelectedPropId(e.target.value);
                setSelectedRoomId(next?.rooms[0]?.id ?? '');
                setSelectedPlanId(next?.rooms[0]?.ratePlans[0]?.id ?? '');
              }}
              className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs"
            >
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select
              value={currentPlan?.id ?? ''}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs"
            >
              {currentRoom?.ratePlans.map((rp) => (
                <option key={rp.id} value={rp.id}>
                  {currentRoom.name} · {rp.type} {rp.slotHours ? `${rp.slotHours}h` : 'Night'} (₹{Math.round(rp.pricePaise / 100)})
                </option>
              ))}
            </select>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            {currentPlan?.type === RatePlanType.HOURLY ? (
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            ) : (
              <input type="date" value={checkOutDate} onChange={(e) => setCheckOutDate(e.target.value)} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs" />
            )}
            <button type="submit" className="min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white">
              Confirm manual booking
            </button>
          </div>
        </form>

        {refundBookingId && (
          <form onSubmit={handleRefund} className="space-y-3 rounded-xl border border-red-300 bg-white p-5">
            <h2 className="text-sm font-bold text-red-700">Issue refund &amp; cancel booking</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input type="number" min={1} value={refundInr} onChange={(e) => setRefundInr(e.target.value)} placeholder="Amount (INR)" className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] px-3 text-xs" />
              <select value={refundTo} onChange={(e) => setRefundTo(e.target.value as 'ORIGINAL' | 'WALLET')} className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs">
                <option value="ORIGINAL">Original payment method</option>
                <option value="WALLET">Guest wallet credit</option>
              </select>
              <input type="text" required value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Refund reason" className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] px-3 text-xs" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="min-h-[38px] rounded-lg bg-red-700 px-4 text-xs font-bold text-white">Process refund</button>
              <button type="button" onClick={() => setRefundBookingId('')} className="min-h-[38px] rounded-lg border px-3 text-xs">Cancel</button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">All bookings ({bookings.length})</h2>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs">
              <option value="">All statuses</option>
              <option value="HELD">HELD</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>
          {bookings.map((b) => (
            <article key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-white p-4 text-xs">
              <div>
                <p className="font-bold text-[var(--color-ink)]">
                  {b.referenceCode} · {b.room.property.name} ({b.room.name})
                </p>
                <p className="text-[var(--color-ink-muted)]">
                  {b.guest.email} · {b.bookingType} · ₹{(b.totalAmountPaise / 100).toFixed(0)} · {b.status}
                </p>
              </div>
              {b.status === 'CONFIRMED' && (
                <button
                  type="button"
                  onClick={() => {
                    setRefundBookingId(b.id);
                    setRefundInr(String(Math.round(b.totalAmountPaise / 100)));
                  }}
                  className="min-h-[34px] rounded-lg border border-red-300 px-3 font-semibold text-red-700"
                >
                  Refund / Cancel
                </button>
              )}
            </article>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
