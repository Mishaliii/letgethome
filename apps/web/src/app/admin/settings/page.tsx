'use client';

import type { AdminAuditLogItem } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminAuditLogSection } from '../../../components/admin/AdminAuditLogSection';
import { AdminShell } from '../../../components/admin/AdminShell';
import { fetchAdminAuditLogsFiltered } from '../../../lib/admin-control-api';
import {
  createAdminAmenity,
  createAdminArea,
  createAdminCity,
  fetchAdminAmenities,
  fetchAdminCities,
  fetchAdminSettings,
  updateAdminSettings,
} from '../../../lib/admin-ops-api';
import { useAuth } from '../../../lib/auth-store';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export default function AdminSettingsPage() {
  const { accessToken, user } = useAuth();
  const [gstBps, setGstBps] = useState('1200');
  const [holdMins, setHoldMins] = useState('10');
  const [bufferMins, setBufferMins] = useState('60');
  const [commissionBps, setCommissionBps] = useState('1500');
  const [hourlyCancelMins, setHourlyCancelMins] = useState('120');
  const [dailyCancelMins, setDailyCancelMins] = useState('1440');

  const [cities, setCities] = useState<Array<{ id: string; name: string; slug: string; areas: Array<{ id: string; name: string }> }>>([]);
  const [amenities, setAmenities] = useState<Array<{ id: string; code: string; label: string; category: string }>>([]);
  const [logs, setLogs] = useState<AdminAuditLogItem[]>([]);
  const [cityName, setCityName] = useState('');
  const [citySlug, setCitySlug] = useState('');
  const [areaCityId, setAreaCityId] = useState('');
  const [areaName, setAreaName] = useState('');
  const [amCode, setAmCode] = useState('');
  const [amLabel, setAmLabel] = useState('');
  const [amCategory, setAmCategory] = useState('Services and conveniences');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      const [settings, cityList, amList, auditList] = await Promise.all([
        fetchAdminSettings(accessToken),
        fetchAdminCities(accessToken),
        fetchAdminAmenities(accessToken),
        fetchAdminAuditLogsFiltered({}, accessToken),
      ]);
      const map = new Map(settings.map((s) => [s.key, s.value]));
      if (map.has('gst_rate_bps')) setGstBps(String(map.get('gst_rate_bps')));
      if (map.has('hold_window_minutes')) setHoldMins(String(map.get('hold_window_minutes')));
      if (map.has('cleaning_buffer_minutes')) setBufferMins(String(map.get('cleaning_buffer_minutes')));
      if (map.has('commission_bps')) setCommissionBps(String(map.get('commission_bps')));
      const cancel = map.get('cancellation_policy') as { hourlyFreeBeforeMinutes?: number; dailyFreeBeforeMinutes?: number } | undefined;
      if (cancel?.hourlyFreeBeforeMinutes) setHourlyCancelMins(String(cancel.hourlyFreeBeforeMinutes));
      if (cancel?.dailyFreeBeforeMinutes) setDailyCancelMins(String(cancel.dailyFreeBeforeMinutes));

      setCities(cityList);
      if (!areaCityId && cityList[0]) setAreaCityId(cityList[0].id);
      setAmenities(amList);
      setLogs(auditList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load settings.');
    }
  }, [accessToken, areaCityId, user?.role]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function runAction(label: string, fn: () => Promise<unknown>) {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(label);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  return (
    <AdminShell title="Platform settings, catalog & audit log" subtitle="Configure pricing/booking parameters, manage Kerala cities/areas/amenities, and audit actions.">
      <div className="space-y-7">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAction('Platform settings saved.', () =>
              updateAdminSettings(
                {
                  gst_rate_bps: Number(gstBps),
                  hold_window_minutes: Number(holdMins),
                  cleaning_buffer_minutes: Number(bufferMins),
                  commission_bps: Number(commissionBps),
                  cancellation_policy: {
                    hourlyFreeBeforeMinutes: Number(hourlyCancelMins),
                    dailyFreeBeforeMinutes: Number(dailyCancelMins),
                    lateRefundBps: 0,
                  },
                },
                accessToken!,
              ),
            );
          }}
          className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5"
        >
          <h2 className="text-base font-bold">
            Core booking &amp; fee settings{SHOW_TODO ? ' (TODO-confirm initial defaults)' : ''}
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <label><span className="block font-semibold">GST (bps)</span><input type="number" value={gstBps} onChange={(e) => setGstBps(e.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border px-2.5" /></label>
            <label><span className="block font-semibold">Hold window (mins)</span><input type="number" value={holdMins} onChange={(e) => setHoldMins(e.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border px-2.5" /></label>
            <label><span className="block font-semibold">Cleaning buffer (mins)</span><input type="number" value={bufferMins} onChange={(e) => setBufferMins(e.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border px-2.5" /></label>
            <label><span className="block font-semibold">Commission (bps)</span><input type="number" value={commissionBps} onChange={(e) => setCommissionBps(e.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border px-2.5" /></label>
            <label><span className="block font-semibold">Hourly free cancel (mins)</span><input type="number" value={hourlyCancelMins} onChange={(e) => setHourlyCancelMins(e.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border px-2.5" /></label>
            <label><span className="block font-semibold">Daily free cancel (mins)</span><input type="number" value={dailyCancelMins} onChange={(e) => setDailyCancelMins(e.target.value)} className="mt-1 min-h-[38px] w-full rounded-lg border px-2.5" /></label>
          </div>
          <button type="submit" className="min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white">Save settings</button>
        </form>

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Cities, areas &amp; amenities</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('City added.', () => createAdminCity({ name: cityName, slug: citySlug }, accessToken!));
              setCityName('');
              setCitySlug('');
            }}
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            <input type="text" required value={cityName} onChange={(e) => setCityName(e.target.value)} placeholder="City name" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <input type="text" required value={citySlug} onChange={(e) => setCitySlug(e.target.value)} placeholder="city-slug" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-dark-panel)] text-xs font-bold text-white">Add city</button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('Area added.', () => createAdminArea({ cityId: areaCityId, name: areaName, slug: areaName.toLowerCase().replace(/\s+/g, '-') }, accessToken!));
              setAreaName('');
            }}
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            <select value={areaCityId} onChange={(e) => setAreaCityId(e.target.value)} className="min-h-[38px] rounded-lg border bg-white px-2 text-xs">
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.areas.length} areas)</option>)}
            </select>
            <input type="text" required value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="New area name" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-dark-panel)] text-xs font-bold text-white">Add area</button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('Amenity added.', () => createAdminAmenity({ code: amCode, label: amLabel, icon: 'amenity', category: amCategory }, accessToken!));
              setAmCode('');
              setAmLabel('');
            }}
            className="grid grid-cols-1 gap-2 sm:grid-cols-4"
          >
            <input type="text" required value={amCode} onChange={(e) => setAmCode(e.target.value)} placeholder="Amenity code" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <input type="text" required value={amLabel} onChange={(e) => setAmLabel(e.target.value)} placeholder="Label" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <input type="text" required value={amCategory} onChange={(e) => setAmCategory(e.target.value)} placeholder="Category" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-brand-orange)] text-xs font-bold text-white">Add amenity ({amenities.length})</button>
          </form>
        </section>

        <AdminAuditLogSection
          logs={logs}
          onFilter={(filters) => {
            if (!accessToken) return;
            void fetchAdminAuditLogsFiltered(filters, accessToken)
              .then(setLogs)
              .catch((err) => setError(err instanceof Error ? err.message : 'Unable to filter audit log.'));
          }}
        />
      </div>
    </AdminShell>
  );
}
