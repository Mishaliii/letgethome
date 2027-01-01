import type {
  OwnerBankDetails,
  OwnerChecklistItem,
  OwnerJourneyStage,
  OwnerNotificationItem,
  OwnerOverviewResponse,
  OwnerStatus,
} from '@letgethome/types';
import { sanitizePlainText } from '../../common/plain-text.util.js';

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const head = local.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export function maskBankAccount(raw: unknown): OwnerBankDetails | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const accountHolder = typeof obj.accountHolder === 'string' ? obj.accountHolder.trim() : undefined;
  const ifsc = typeof obj.ifsc === 'string' ? obj.ifsc.trim().toUpperCase() : undefined;
  const rawLast4 = typeof obj.accountLast4 === 'string' ? obj.accountLast4.trim() : '';
  const rawNum = typeof obj.accountNumber === 'string' ? obj.accountNumber.replace(/\s+/g, '') : '';
  const digits = rawNum.replace(/\D/g, '');
  const accountLast4 = rawLast4.slice(-4) || (digits.length >= 4 ? digits.slice(-4) : undefined);
  const maskedAccount = accountLast4 ? `••••••${accountLast4}` : undefined;
  if (!accountHolder && !ifsc && !accountLast4) return null;
  return { accountHolder, ifsc, accountLast4, maskedAccount };
}

export function normalizeBankAccountForSave(
  incoming: Record<string, string>,
  existingRaw: unknown,
): Record<string, string> {
  const existing = maskBankAccount(existingRaw);
  const accountHolder = sanitizePlainText(incoming.accountHolder ?? existing?.accountHolder ?? '').slice(0, 80);
  const ifsc = sanitizePlainText(incoming.ifsc ?? existing?.ifsc ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
  const typed = (incoming.accountNumber ?? '').trim();
  const isMaskedPlaceholder = typed.includes('•') || typed.includes('*');
  const digits = typed.replace(/\D/g, '');
  const accountLast4 = !isMaskedPlaceholder && digits.length >= 4 ? digits.slice(-4) : (existing?.accountLast4 ?? '');
  const out: Record<string, string> = {};
  if (accountHolder) out.accountHolder = accountHolder;
  if (ifsc) out.ifsc = ifsc;
  if (accountLast4) {
    out.accountLast4 = accountLast4;
    out.maskedAccount = `••••••${accountLast4}`;
  }
  return out;
}

export function resolveOwnerStage(params: {
  ownerStatus: OwnerStatus;
  profileComplete: boolean;
  kycSubmitted: boolean;
  properties: Array<{ status: string; rejectionReason: string | null }>;
}): OwnerJourneyStage {
  const { ownerStatus, profileComplete, kycSubmitted, properties } = params;
  if (ownerStatus === 'SUSPENDED') return 'SUSPENDED';
  if (ownerStatus === 'REJECTED') return 'REJECTED';
  if (ownerStatus === 'PENDING') return 'AWAITING_APPROVAL';
  const hasActive = properties.some((p) => p.status === 'ACTIVE');
  const hasRejected = properties.some((p) => p.status === 'DRAFT' && Boolean(p.rejectionReason));
  const hasInReview = properties.some((p) => p.status === 'PENDING_REVIEW');
  if (hasRejected && !hasActive) return 'REJECTED';
  if (hasActive) return 'LIVE';
  if (hasInReview) return 'PROPERTY_IN_REVIEW';
  if (!profileComplete || !kycSubmitted) return 'COMPLETE_PROFILE_KYC';
  return 'READY_TO_ADD_PROPERTY';
}

export function buildOwnerChecklist(params: {
  ownerStatus: OwnerStatus;
  profileComplete: boolean;
  kycSubmitted: boolean;
  properties: Array<{ status: string; rooms: Array<{ id: string }> }>;
}): OwnerChecklistItem[] {
  const hasProperty = params.properties.length > 0;
  const hasRoom = params.properties.some((p) => p.rooms.length > 0);
  const hasSubmittedOrActive = params.properties.some((p) => p.status === 'PENDING_REVIEW' || p.status === 'ACTIVE');
  return [
    { id: 'profile', label: 'Complete business & payout profile', done: params.profileComplete, href: '/owner/profile', ctaLabel: 'Edit profile' },
    { id: 'kyc', label: 'Upload KYC / ownership documents', done: params.kycSubmitted, href: '/owner/documents', ctaLabel: 'Upload KYC' },
    { id: 'approval', label: 'Admin partner approval', done: params.ownerStatus === 'APPROVED', href: '/owner/documents', ctaLabel: 'View KYC' },
    { id: 'property', label: 'Create your first property listing', done: hasProperty && hasRoom, href: '/owner/properties', ctaLabel: 'Add property' },
    { id: 'submit', label: 'Submit property for admin review', done: hasSubmittedOrActive, href: '/owner/properties', ctaLabel: 'Submit stay' },
  ];
}

export function buildOwnerNotifications(params: {
  ownerStatus: OwnerStatus;
  rejectionReason: string | null;
  docs: Array<{ id: string; docType: string; status: string; createdAt: Date }>;
  properties: Array<{ id: string; name: string; status: string; rejectionReason: string | null; updatedAt: Date }>;
  bookings: Array<{ id: string; referenceCode: string; status: string; createdAt: Date; propertyName: string }>;
}): OwnerNotificationItem[] {
  const items: OwnerNotificationItem[] = [];
  if (params.ownerStatus === 'SUSPENDED') {
    items.push({ id: 'acct-susp', kind: 'ACCOUNT', title: 'Owner account suspended', detail: params.rejectionReason || 'Contact Let Get Home support for assistance.', createdAt: new Date().toISOString(), href: '/owner' });
  } else if (params.ownerStatus === 'REJECTED') {
    items.push({ id: 'acct-rej', kind: 'ACCOUNT', title: 'Owner application rejected', detail: params.rejectionReason || 'Upload updated KYC documents to reopen review.', createdAt: new Date().toISOString(), href: '/owner/documents' });
  } else if (params.ownerStatus === 'PENDING') {
    items.push({ id: 'acct-pend', kind: 'ACCOUNT', title: 'Partner verification in progress', detail: 'Complete your business profile and KYC documents while awaiting approval.', createdAt: new Date().toISOString(), href: '/owner/documents' });
  }
  for (const d of params.docs.slice(0, 3)) {
    items.push({ id: `doc-${d.id}`, kind: 'DOCUMENT', title: `Document ${d.docType}: ${d.status}`, detail: d.status === 'REJECTED' ? 'Please re-upload a clear document.' : 'KYC document status updated.', createdAt: d.createdAt.toISOString(), href: '/owner/documents' });
  }
  for (const p of params.properties.slice(0, 4)) {
    if (p.status === 'DRAFT' && p.rejectionReason) {
      items.push({ id: `prop-rej-${p.id}`, kind: 'PROPERTY', title: `${p.name} needs changes`, detail: p.rejectionReason, createdAt: p.updatedAt.toISOString(), href: '/owner/properties' });
    } else if (p.status === 'ACTIVE') {
      items.push({ id: `prop-live-${p.id}`, kind: 'PROPERTY', title: `${p.name} is live`, detail: 'Guests can now search and book this property.', createdAt: p.updatedAt.toISOString(), href: '/owner/properties' });
    }
  }
  for (const b of params.bookings.slice(0, 4)) {
    items.push({ id: `bk-${b.id}`, kind: 'BOOKING', title: `Booking ${b.referenceCode} (${b.status})`, detail: p.nameOrProp(b.propertyName), createdAt: b.createdAt.toISOString(), href: '/owner/bookings' });
  }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
}

const p = { nameOrProp: (n: string) => `${n} reservation update.` };
export type { OwnerOverviewResponse };
