import type {
  BookingStatus,
  GiftCardStatus,
  OwnerStatus,
  PropertyStatus,
  PropertyType,
  RatePlanType,
  UserRole,
} from './index.js';

export interface AdminDashboardResponse {
  todayBookingsCount: number;
  todayRevenuePaise: number;
  pendingOwnersCount: number;
  pendingPropertiesCount: number;
  pendingCallbacksCount: number;
  unsettledPayoutPaise: number;
}

export interface AdminOwnerListItem {
  id: string;
  userId: string;
  businessName: string;
  status: OwnerStatus;
  rejectionReason: string | null;
  approvedAt: string | null;
  createdAt: string;
  user: { id: string; email: string; name: string; phone: string | null };
  documents: Array<{ id: string; docType: string; storageKey: string; status: string; createdAt: string }>;
  _count: { properties: number };
}

export interface AdminPropertyListItem {
  id: string;
  referenceCode: string;
  name: string;
  type: PropertyType;
  status: PropertyStatus;
  verified: boolean;
  featuredOrder?: number | null;
  starClass: number | null;
  starClassConfirmed: boolean;
  googlePlaceId?: string | null;
  googlePlaceIdConfirmed?: boolean;
  rejectionReason: string | null;
  city: { id: string; name: string; slug: string };
  area: { id: string; name: string; slug: string };
  owner: { id: string; businessName: string; status: OwnerStatus };
  documents: Array<{ id: string; docType: string; storageKey: string; status: string }>;
  rooms: Array<{
    id: string;
    name: string;
    roomType: string;
    ratePlans: Array<{ id: string; type: RatePlanType; slotHours: number | null; pricePaise: number }>;
  }>;
  photos: Array<{ id: string; url: string }>;
}

export interface AdminBookingListItem {
  id: string;
  referenceCode: string;
  status: BookingStatus;
  bookingType: RatePlanType;
  startAt: string;
  endAt: string;
  totalAmountPaise: number;
  commissionPaise: number;
  guest: { id: string; name: string; email: string };
  room: { id: string; name: string; property: { id: string; name: string; referenceCode: string } };
  refunds: Array<{ id: string; amountPaise: number; status: string; reason: string | null }>;
}

export interface AdminPayoutListItem {
  id: string;
  ownerId: string;
  totalPaise: number;
  status: string;
  referenceNo: string | null;
  paidAt: string | null;
  createdAt: string;
  owner: { businessName: string; user: { email: string } };
}

export interface AdminUserListItem {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  ownerProfile: { id: string; status: OwnerStatus } | null;
}

export interface AdminCouponItem {
  id: string;
  code: string;
  discountType: 'PERCENT' | 'FLAT_PAISE';
  value: number;
  maxDiscountPaise: number | null;
  minBookingPaise: number;
  applicableType: RatePlanType | null;
  maxUses: number | null;
  perUserLimit: number;
  usedCount: number;
  validFrom: string;
  validTo: string;
  isActive: boolean;
}

export interface AdminGiftCardItem {
  id: string;
  code: string;
  amountPaise: number;
  recipientEmail: string;
  status: GiftCardStatus;
  expiresAt: string;
  createdAt: string;
  purchaser: { email: string; name: string };
}

export interface AdminBannerItem {
  id: string;
  title: string;
  subtitle: string | null;
  imageKey: string;
  targetUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminChatSessionItem {
  id: string;
  userId: string | null;
  escalated: boolean;
  createdAt: string;
  user: { email: string; name: string } | null;
  messages: Array<{ id: string; role: string; content: string; createdAt: string }>;
}

export interface AdminAuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { email: string; name: string } | null;
}

export interface AdminUserDetailResponse extends AdminUserListItem {
  emailVerifiedAt: string | null;
  activeSessionCount: number;
  walletBalancePaise: number;
  bookingsCount: number;
  recentBookings: Array<{
    id: string;
    referenceCode: string;
    status: BookingStatus;
    totalAmountPaise: number;
    startAt: string;
    propertyName: string;
  }>;
}

export interface AdminPaymentLedgerItem {
  kind: 'PAYMENT' | 'REFUND';
  id: string;
  bookingId: string | null;
  bookingReferenceCode: string | null;
  propertyName: string | null;
  guestEmail: string | null;
  provider: string;
  providerRefId: string | null;
  amountPaise: number;
  status: string;
  reason: string | null;
  createdAt: string;
}

export interface AdminPayoutPreviewItem {
  ownerId: string;
  businessName: string;
  ownerEmail: string;
  completedBookingsCount: number;
  netPayablePaise: number;
}

export interface AdminFeaturedPropertyItem {
  id: string;
  referenceCode: string;
  name: string;
  cityName: string;
  areaName: string;
  verified: boolean;
  featuredOrder: number | null;
}

export interface AdminSystemStatusResponse {
  adminRequireOtp: boolean;
  adminOtpEmailConfigured: boolean;
  mailProvider: 'console' | 'smtp' | 'resend';
  adminAlertEmailConfigured: boolean;
  storageProvider: 'LOCAL' | 'S3';
  storageWritable: boolean;
  nodeEnv: string;
}

export interface AdminTeamMemberItem {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  isDemo?: boolean;
  mustChangePassword: boolean;
  emailVerifiedAt: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
  activeSessionCount: number;
}

export interface CreateAdminTeamResponse {
  admin: AdminTeamMemberItem;
  temporaryPassword: string;
}

export interface AdminEmailChangeRequestResponse {
  message: string;
  newEmail: string;
  expiresInMinutes: number;
  retryAfterSeconds: number;
  mailerProvider: 'console' | 'smtp' | 'resend';
  demoCode?: string;
}

export interface AdminUnlockLoginResponse {
  email: string;
  unlocked: boolean;
}
