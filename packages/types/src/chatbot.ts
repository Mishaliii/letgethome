export interface ChatCard {
  type: 'property' | 'availability' | 'booking' | 'policy' | 'callback';
  title: string;
  subtitle?: string;
  href?: string;
  meta?: Record<string, string | number | boolean | null>;
}

export interface CreateChatSessionResponse {
  sessionId: string;
  guestToken: string | null;
  createdAt: string;
}

export interface ChatMessageResponse {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'TOOL';
  content: string;
  cards: ChatCard[];
  escalationOffered: boolean;
  createdAt: string;
}

export interface SendChatMessageResponse {
  sessionId: string;
  reply: ChatMessageResponse;
}

export interface ChatHistoryResponse {
  sessionId: string;
  messages: ChatMessageResponse[];
}

export interface FaqItem {
  id: string;
  slug: string;
  category: string;
  question: string;
  answer: string;
  isActive: boolean;
  sortOrder: number;
}
