export enum UserRole {
  GUEST = 'GUEST',
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
}

export enum OwnerStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  SUSPENDED = 'SUSPENDED',
}

export enum PropertyType {
  HOTEL = 'HOTEL',
  VILLA = 'VILLA',
  HOMESTAY = 'HOMESTAY',
  APARTMENT = 'APARTMENT',
  RESORT = 'RESORT',
}

export enum PropertyStatus {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum RatePlanType {
  HOURLY = 'HOURLY',
  DAILY = 'DAILY',
}

export enum BookingStatus {
  HELD = 'HELD',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
  NO_SHOW = 'NO_SHOW',
}

export enum PaymentStatus {
  CREATED = 'CREATED',
  CAPTURED = 'CAPTURED',
  FAILED = 'FAILED',
}

export enum LedgerEntryType {
  BOOKING_CREDIT = 'BOOKING_CREDIT',
  COMMISSION_DEBIT = 'COMMISSION_DEBIT',
  GST_DEBIT = 'GST_DEBIT',
  CANCELLATION_REVERSAL = 'CANCELLATION_REVERSAL',
  PAYOUT_DEBIT = 'PAYOUT_DEBIT',
  ADJUSTMENT = 'ADJUSTMENT',
}

export enum WalletLedgerEntryType {
  CASHBACK_CREDIT = 'CASHBACK_CREDIT',
  REFUND_CREDIT = 'REFUND_CREDIT',
  GIFT_CARD_REDEEM = 'GIFT_CARD_REDEEM',
  REFERRAL_CREDIT = 'REFERRAL_CREDIT',
  BOOKING_DEBIT = 'BOOKING_DEBIT',
  REVERSAL = 'REVERSAL',
}

export enum GiftCardStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  ACTIVE = 'ACTIVE',
  REDEEMED = 'REDEEMED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

export enum CallbackStatus {
  NEW = 'NEW',
  CONTACTED = 'CONTACTED',
  CLOSED = 'CLOSED',
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  database: 'up' | 'down';
}

export type MailerProviderKind = 'resend' | 'smtp' | 'console';

export interface OtpRequestDto {
  email: string;
}

export interface OtpRequestResponse {
  message: string;
  expiresInMinutes: number;
  retryAfterSeconds: number;
  cooldownSeconds: number;
  nextResendAt: string;
  mailerProvider?: MailerProviderKind;
  demoCode?: string;
}

export interface OtpStatusResponse {
  email: string;
  retryAfterSeconds: number;
  cooldownSeconds: number;
  nextResendAt: string | null;
  mailerProvider?: MailerProviderKind;
}

export interface OtpVerifyDto {
  email: string;
  code: string;
  role?: UserRole.GUEST | UserRole.OWNER;
  name?: string;
  businessName?: string;
}

export interface SignupDto {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  referralCode?: string;
  role?: UserRole.GUEST | UserRole.OWNER;
  businessName?: string;
}

export interface LoginPasswordDto {
  email: string;
  password: string;
}

export interface ResetPasswordDto {
  email: string;
  code: string;
  password: string;
  confirmPassword: string;
}

export interface SetPasswordDto {
  password: string;
  confirmPassword: string;
}

export interface ChangePasswordDto {
  currentPassword: string;
  password: string;
  confirmPassword: string;
}

export interface AdminLoginStartDto {
  email: string;
  password: string;
}

export interface AdminLoginStartResponse extends OtpRequestResponse {
  challengeToken: string;
}

export interface AdminLoginResendDto {
  challengeToken: string;
}

export interface AdminLoginVerifyDto {
  challengeToken: string;
  code: string;
}

export interface UserProfileResponse {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  referralCode?: string;
  role: UserRole;
  ownerStatus?: OwnerStatus;
  hasPassword?: boolean;
  needsPasswordSetup?: boolean;
  mustChangePassword?: boolean;
  emailVerified?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  user: UserProfileResponse;
}

export interface UploadedFileResponse {
  storageKey: string;
  url: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface PropertyAvailabilityResponse {
  propertyId: string;
  referenceCode: string;
  window: {
    startAt: string;
    endAt: string;
    bufferEndAt: string;
    cleaningBufferMinutes: number;
  };
  availableRooms: import('./listing.js').AvailableRoomItem[];
}

export interface AutocompleteResponse {
  cities: Array<{ id: string; name: string; slug: string }>;
  areas: Array<{ id: string; name: string; slug: string; cityName: string; citySlug: string }>;
}

export interface QuoteRequestDto {
  roomId: string;
  ratePlanId: string;
  type: RatePlanType;
  startAt?: string;
  hours?: number;
  checkInDate?: string;
  checkOutDate?: string;
  couponCode?: string;
  useWallet?: boolean;
}

export interface QuoteResponse {
  roomId: string;
  ratePlanId: string;
  bookingType: RatePlanType;
  startAt: string;
  endAt: string;
  bufferEndAt: string;
  baseAmountPaise: number;
  discountPaise: number;
  walletUsedPaise: number;
  gstRateBps: number;
  gstPaise: number;
  totalAmountPaise: number;
}

export interface CreateBookingDto extends QuoteRequestDto {}

export interface BookingResponse {
  id: string;
  referenceCode: string;
  status: BookingStatus;
  roomId: string;
  bookingType: RatePlanType;
  startAt: string;
  endAt: string;
  bufferEndAt: string;
  baseAmountPaise: number;
  discountPaise: number;
  walletUsedPaise: number;
  gstPaise: number;
  totalAmountPaise: number;
  holdExpiresAt: string | null;
}

export interface PaymentOrderResponse {
  paymentId: string;
  bookingId: string;
  provider: string;
  providerOrderId: string;
  amountPaise: number;
  currency: 'INR';
  mockSuccessUrl?: string;
}

export interface CancelBookingResponse {
  bookingId: string;
  status: BookingStatus;
  refundPaise: number;
  freeCancellation: boolean;
  refundTo?: 'ORIGINAL' | 'WALLET';
}

export interface WalletResponse {
  id: string;
  userId: string;
  balancePaise: number;
}

export interface CouponValidationResponse {
  valid: boolean;
  code: string;
  discountPaise: number;
  reason?: string;
}

export interface RewardsMeResponse {
  completedBookings: number;
  tierName: string;
  cashbackBps: number;
  nextTierName: string | null;
  nextTierMinBookings: number | null;
}

export interface GiftCardResponse {
  id: string;
  code: string;
  amountPaise: number;
  recipientEmail: string;
  status: GiftCardStatus;
  expiresAt: string;
  providerOrderId?: string;
  mockSuccessUrl?: string;
}

export interface ReferralMeResponse {
  referralCode: string;
  referrals: Array<{
    id: string;
    status: string;
    rewardPaise: number;
    creditedAt: string | null;
  }>;
}

export * from './notify.js';
export * from './chatbot.js';
export * from './social.js';
export * from './account.js';
export * from './admin.js';
export * from './owner.js';
export * from './listing.js';
