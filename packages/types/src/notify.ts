export type CallbackStatusType = 'NEW' | 'CALLED' | 'CONTACTED' | 'CLOSED';

export interface CallbackItem {
  id: string;
  userId: string | null;
  name: string;
  phone: string;
  preferredTime: string | null;
  city: string | null;
  topic: string | null;
  source: string;
  status: CallbackStatusType;
  notes: string | null;
  createdAt: string;
}

export interface CreateCallbackResponse {
  id: string;
  status: CallbackStatusType;
  createdAt: string;
}

export interface AdminCallbacksResponse {
  items: CallbackItem[];
  total: number;
  page: number;
  limit: number;
}

export type NotificationTemplateKey =
  | 'OTP'
  | 'BOOKING_CONFIRMED_GUEST'
  | 'BOOKING_CONFIRMED_OWNER'
  | 'BOOKING_CONFIRMED_ADMIN'
  | 'BOOKING_CANCELLED'
  | 'REFUND_ISSUED'
  | 'OWNER_APPROVED'
  | 'OWNER_REJECTED'
  | 'OWNER_DOCS_REQUESTED'
  | 'OWNER_SIGNUP_ADMIN'
  | 'GIFT_CARD_RECEIVED'
  | 'CALLBACK_RECEIVED_ADMIN';
