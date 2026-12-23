import type {
  ChatHistoryResponse,
  CreateChatSessionResponse,
  SendChatMessageResponse,
} from '@letgethome/types';
import { ApiError, apiFetch } from './api-client';

export { ApiError };

function chatHeaders(accessToken?: string | null, guestToken?: string | null) {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (!accessToken && guestToken) headers['x-guest-token'] = guestToken;
  return headers;
}

export function createChatSession(accessToken?: string | null) {
  return apiFetch<CreateChatSessionResponse>('/chat/sessions', {
    method: 'POST',
    headers: chatHeaders(accessToken),
  });
}

export function fetchChatHistory(
  sessionId: string,
  accessToken?: string | null,
  guestToken?: string | null,
) {
  return apiFetch<ChatHistoryResponse>(`/chat/sessions/${encodeURIComponent(sessionId)}/messages`, {
    headers: chatHeaders(accessToken, guestToken),
  });
}

export function sendChatMessage(
  sessionId: string,
  content: string,
  accessToken?: string | null,
  guestToken?: string | null,
) {
  return apiFetch<SendChatMessageResponse>(`/chat/sessions/${encodeURIComponent(sessionId)}/messages`, {
    method: 'POST',
    headers: chatHeaders(accessToken, guestToken),
    body: JSON.stringify({ content }),
  });
}

export function confirmChatCallback(
  sessionId: string,
  payload: { name: string; phone: string; city?: string; preferredTime?: string; topic?: string },
  accessToken?: string | null,
  guestToken?: string | null,
) {
  return apiFetch<SendChatMessageResponse>(
    `/chat/sessions/${encodeURIComponent(sessionId)}/confirm-callback`,
    {
      method: 'POST',
      headers: chatHeaders(accessToken, guestToken),
      body: JSON.stringify(payload),
    },
  );
}
