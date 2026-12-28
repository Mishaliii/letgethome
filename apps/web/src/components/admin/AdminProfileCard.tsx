'use client';

import { useEffect, useState } from 'react';
import { updateMyProfile } from '../../lib/account-api';
import { useAuth } from '../../lib/auth-store';

export function AdminProfileCard() {
  const { accessToken, user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !user) return;
    setMsg('');
    setError('');
    if (name.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateMyProfile({ name: name.trim() }, accessToken);
      updateUser(updated);
      setMsg('Admin profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update admin name.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSave}
      className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5"
    >
      <div>
        <h2 className="text-base font-bold text-[var(--color-ink)]">Admin profile</h2>
        <p className="text-xs text-[var(--color-ink-muted)]">Update your display name shown across audit and panel headers.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="admin-profile-name" className="mb-1 block text-xs font-semibold text-[var(--color-ink-muted)]">
            Display name
          </label>
          <input
            id="admin-profile-name"
            type="text"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-[42px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save name'}
        </button>
      </div>
      {msg && <p className="text-xs font-semibold text-green-700">{msg}</p>}
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
