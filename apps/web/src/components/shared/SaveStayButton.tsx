'use client';

import { Heart } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { removeFromWishlist, saveToWishlist } from '../../lib/account-api';
import { useAuth } from '../../lib/auth-store';

interface SaveStayButtonProps {
  propertyId: string;
  initialSaved?: boolean;
  onChange?: (saved: boolean) => void;
}

export function SaveStayButton({ propertyId, initialSaved = false, onChange }: SaveStayButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { accessToken } = useAuth();
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);

  async function toggleSave() {
    if (!accessToken) {
      router.push(`/signin?redirect=${encodeURIComponent(pathname || '/stays')}`);
      return;
    }
    setBusy(true);
    try {
      if (saved) {
        await removeFromWishlist(propertyId, accessToken);
        setSaved(false);
        onChange?.(false);
      } else {
        await saveToWishlist(propertyId, accessToken);
        setSaved(true);
        onChange?.(true);
      }
    } catch {
      // Ignore transient wishlist toggle failures
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void toggleSave()}
      aria-label={saved ? 'Remove from saved stays' : 'Save stay'}
      aria-pressed={saved}
      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)] disabled:opacity-60"
    >
      <Heart
        className={`h-4 w-4 ${saved ? 'fill-[var(--color-brand-orange)] text-[var(--color-brand-orange)]' : 'text-[var(--color-ink-muted)]'}`}
        aria-hidden="true"
      />
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  );
}
