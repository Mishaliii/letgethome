'use client';

import type { OwnerOverviewResponse } from '@letgethome/types';
import { AlertTriangle, CheckCircle2, Clock, PhoneCall, ShieldAlert, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useSupport } from '../support/SupportContext';

export function OwnerStageBanner({ overview }: { overview: OwnerOverviewResponse }) {
  const { openCallbackModal } = useSupport();

  if (overview.stage === 'SUSPENDED') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 p-5 text-red-900" role="alert">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-extrabold">Account suspended</p>
            <p className="mt-1 text-xs text-red-800">
              {overview.rejectionReason || 'Your partner account is currently suspended. Creating or publishing properties is disabled.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openCallbackModal({ source: 'FOOTER', topic: 'Suspended owner account support' })}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-700 px-4 text-xs font-semibold text-white"
        >
          <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Contact support</span>
        </button>
      </div>
    );
  }

  if (overview.stage === 'AWAITING_APPROVAL') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8B36A] bg-[var(--color-offer-fill)] p-5">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-extrabold text-[var(--color-ink)]">Waiting for admin approval</h2>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              Your email is verified. Complete your business profile and upload KYC documents while an admin reviews your account.
            </p>
            {overview.rejectionReason && (
              <p className="mt-1.5 text-xs font-bold text-amber-900">
                Admin note: {overview.rejectionReason}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/owner/profile" className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-3.5 text-xs font-semibold text-[var(--color-ink)]">
            Complete profile
          </Link>
          <Link href="/owner/documents" className="inline-flex min-h-[38px] items-center rounded-lg bg-[var(--color-brand-orange)] px-3.5 text-xs font-semibold text-white">
            Upload KYC docs
          </Link>
        </div>
      </div>
    );
  }

  if (overview.ownerStatus === 'REJECTED') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 p-5 text-red-900" role="alert">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-extrabold">Owner application rejected</p>
            <p className="mt-1 text-xs text-red-800">
              {overview.rejectionReason || 'Your KYC documents or application details require updates.'} Upload updated KYC documents to reopen review automatically.
            </p>
          </div>
        </div>
        <Link href="/owner/documents" className="inline-flex min-h-[38px] items-center rounded-lg bg-red-700 px-4 text-xs font-semibold text-white">
          Upload KYC docs
        </Link>
      </div>
    );
  }

  if (overview.stage === 'REJECTED') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 p-5 text-red-900" role="alert">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-extrabold">Listing changes requested by admin</p>
            <p className="mt-1 text-xs text-red-800">
              Open My properties to review the admin feedback, fix the requested details, and resubmit for approval.
            </p>
          </div>
        </div>
        <Link href="/owner/properties" className="inline-flex min-h-[38px] items-center rounded-lg bg-red-700 px-4 text-xs font-semibold text-white">
          Fix &amp; resubmit
        </Link>
      </div>
    );
  }

  if (overview.stage === 'COMPLETE_PROFILE_KYC') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-offer-border)] bg-[var(--color-cream-page)] px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--color-ink)]">
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
          <span>Account approved! Complete your payout profile and KYC uploads to finish onboarding.</span>
        </div>
        <div className="flex gap-2">
          {!overview.profileComplete && (
            <Link href="/owner/profile" className="text-xs font-bold text-[var(--color-brand-orange)] underline">Complete profile</Link>
          )}
          {!overview.kycSubmitted && (
            <Link href="/owner/documents" className="text-xs font-bold text-[var(--color-brand-orange)] underline">Upload KYC</Link>
          )}
        </div>
      </div>
    );
  }

  if (overview.stage === 'PROPERTY_IN_REVIEW') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-xs font-semibold text-amber-950">
        <span>Your property has been submitted and is waiting for admin review before going live.</span>
        <Link href="/owner/properties" className="font-bold text-[var(--color-brand-orange)] underline">View submission</Link>
      </div>
    );
  }

  if (overview.stage === 'LIVE') {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-xs font-semibold text-emerald-900">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          Live partner account · {overview.metrics.activePropertiesCount} active stay(s) bookable by guests.
        </span>
      </div>
    );
  }

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-chip)] px-5 py-3.5 text-xs font-semibold text-[var(--color-ink)]">
      <span>Ready to add your first stay! Add rooms, hourly/daily pricing, photos, and house rules, then submit for review.</span>
      <Link href="/owner/properties" className="font-bold text-[var(--color-brand-orange)] underline">Add property</Link>
    </div>
  );
}
