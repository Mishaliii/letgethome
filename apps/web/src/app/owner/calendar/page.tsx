'use client';

import type { OwnerBookingItem, OwnerPropertySummary } from '@letgethome/types';
import { Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import {
  createRoomBlock,
  deleteRoomBlock,
  fetchOwnerBookings,
  fetchOwnerProperties,
} from '../../../lib/owner-api';

export default function OwnerCalendarPage() {
  const { accessToken, user } = useAuth();
  const [properties, setProperties] = useState<OwnerPropertySummary[]>([]);
  const [bookings, setBookings] = useState<OwnerBookingItem[]>([]);
  const [roomId, setRoomId] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const loadCalendar = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    setError('');
    try {
      const [props, bks] = await Promise.all([
        fetchOwnerProperties(accessToken),
        fetchOwnerBookings(accessToken),
      ]);
      setProperties(props);
      setBookings(bks);
      if (!roomId) {
        const firstRoom = props.flatMap((p) => p.rooms)[0];
        if (firstRoom) setRoomId(firstRoom.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load calendar.');
    }
  }, [accessToken, roomId, user?.ownerStatus]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const allRooms = properties.flatMap((p) =>
    p.rooms.map((r) => ({ ...r, propertyName: p.name })),
  );
  const selectedRoom = allRooms.find((r) => r.id === roomId) ?? allRooms[0];

  async function handleAddBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !selectedRoom || !startAt || !endAt) return;
    setError('');
    try {
      await createRoomBlock(
        selectedRoom.id,
        {
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          reason: reason.trim() || undefined,
        },
        accessToken,
      );
      setReason('');
      await loadCalendar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add block.');
    }
  }

  async function handleDeleteBlock(blockId: string) {
    if (!accessToken) return;
    try {
      await deleteRoomBlock(blockId, accessToken);
      await loadCalendar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove block.');
    }
  }

  return (
    <OwnerShell title="Availability calendar & block-outs" subtitle="Block rooms for maintenance or offline stays and review upcoming reservations.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}

        {allRooms.length === 0 ? (
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            No rooms available to block yet. Create a property and room first.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="cal-room" className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">Room</label>
              <select
                id="cal-room"
                value={selectedRoom?.id ?? ''}
                onChange={(e) => setRoomId(e.target.value)}
                className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              >
                {allRooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.propertyName} — {r.name}</option>
                ))}
              </select>
            </div>

            <form onSubmit={handleAddBlock} className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5 sm:grid-cols-4">
              <input type="datetime-local" required value={startAt} onChange={(e) => setStartAt(e.target.value)} aria-label="Block start" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
              <input type="datetime-local" required value={endAt} onChange={(e) => setEndAt(e.target.value)} aria-label="Block end" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
              <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (e.g. Painting)" aria-label="Block reason" className="min-h-[42px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm" />
              <button type="submit" className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] text-sm font-semibold text-white">Add block-out</button>
            </form>
          </>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <h2 className="text-base font-bold text-[var(--color-ink)]">Active room blocks</h2>
            {!selectedRoom || selectedRoom.blocks.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">No block-out ranges for this room.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {selectedRoom.blocks.map((blk) => (
                  <div key={blk.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--color-divider)] px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold">{new Date(blk.startAt).toLocaleString()} → {new Date(blk.endAt).toLocaleString()}</p>
                      {blk.reason && <p className="text-[var(--color-ink-muted)]">{blk.reason}</p>}
                    </div>
                    <button type="button" onClick={() => void handleDeleteBlock(blk.id)} aria-label="Remove block" className="text-red-600 hover:text-red-800">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
            <h2 className="text-base font-bold text-[var(--color-ink)]">Recent property bookings</h2>
            {bookings.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">No bookings yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {bookings.slice(0, 8).map((b) => (
                  <div key={b.id} className="rounded-lg border border-[var(--color-divider)] px-3 py-2 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{b.referenceCode} · {b.roomName}</span>
                      <span>{b.status}</span>
                    </div>
                    <p className="text-[var(--color-ink-muted)]">{new Date(b.startAt).toLocaleString()} → {new Date(b.endAt).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </OwnerShell>
  );
}
