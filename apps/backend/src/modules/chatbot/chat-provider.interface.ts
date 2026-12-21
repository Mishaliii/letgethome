import type { ChatCard } from '@letgethome/types';

export const CHAT_PROVIDER = Symbol('CHAT_PROVIDER');

export interface ChatTurnHistoryItem {
  role: 'USER' | 'ASSISTANT';
  content: string;
}

export interface ChatTurnContext {
  sessionId: string;
  userId: string | null;
  history: ChatTurnHistoryItem[];
  userMessage: string;
  consecutiveMisses: number;
  confirmedCallback?: {
    name: string;
    phone: string;
    city?: string;
    preferredTime?: string;
    topic?: string;
  };
}

export interface ChatToolResult {
  summary: string;
  cards: ChatCard[];
}

export interface ChatToolExecutor {
  execute(
    name: string,
    args: Record<string, unknown>,
    ctx: ChatTurnContext,
  ): Promise<ChatToolResult>;
}

export interface ChatProviderResult {
  text: string;
  cards: ChatCard[];
  unanswered: boolean;
  escalationOffered: boolean;
}

export interface ChatProvider {
  readonly providerName: 'MOCK' | 'GEMINI';
  reply(ctx: ChatTurnContext, tools: ChatToolExecutor): Promise<ChatProviderResult>;
}
