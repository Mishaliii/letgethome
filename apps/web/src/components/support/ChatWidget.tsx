'use client';

import type { ChatMessageResponse } from '@letgethome/types';
import { MessageCircle, RefreshCw, Send, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../lib/auth-store';
import {
  ApiError,
  createChatSession,
  fetchChatHistory,
  sendChatMessage,
} from '../../lib/chat-api';
import { ChatMessageCards } from './ChatMessageCards';
import { useDialogFocusTrap } from './dialog-focus';
import { useSupport } from './SupportContext';

const QUICK_CHIPS = ['Find a stay', 'Cancellation policy', 'My booking', 'Talk to a person'];
const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export function ChatWidget() {
  const pathname = usePathname() || '/';
  const { accessToken } = useAuth();
  const { openCallbackModal, lastChatReply, modalOpen } = useSupport();
  const compactLauncher =
    pathname.startsWith('/stays') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/bookings') ||
    pathname.startsWith('/wallet') ||
    pathname.startsWith('/rewards') ||
    pathname.startsWith('/wishlist') ||
    pathname.startsWith('/gift-cards');

  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageResponse[]>([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState('');
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listEndRef = useRef<HTMLDivElement>(null);

  const closePanel = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useDialogFocusTrap(open && !modalOpen, panelRef, closePanel);

  useEffect(() => {
    if (lastChatReply) {
      setMessages((prev) =>
        prev.some((m) => m.id === lastChatReply.id) ? prev : [...prev, lastChatReply],
      );
    }
  }, [lastChatReply]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing, open]);

  const ensureSession = useCallback(async () => {
    if (sessionId) return { id: sessionId, token: guestToken };
    const created = await createChatSession(accessToken);
    setSessionId(created.sessionId);
    setGuestToken(created.guestToken);
    return { id: created.sessionId, token: created.guestToken };
  }, [accessToken, guestToken, sessionId]);

  useEffect(() => {
    if (!open || !sessionId) return;
    const poll = setInterval(() => {
      void fetchChatHistory(sessionId, accessToken, guestToken)
        .then((res) => setMessages(res.messages))
        .catch(() => {
          // Keep existing messages if transient poll fails
        });
    }, 15_000);
    return () => clearInterval(poll);
  }, [accessToken, guestToken, open, sessionId]);

  async function dispatchMessage(rawText: string) {
    const text = rawText.trim();
    if (!text) return;

    if (text === 'Talk to a person') {
      openCallbackModal({
        source: 'CHATBOT',
        topic: 'Chatbot escalation',
        chatSessionId: sessionId,
        chatGuestToken: guestToken,
      });
      return;
    }

    setError('');
    setLastFailedText(null);
    const optimistic: ChatMessageResponse = {
      id: `local-${Date.now()}`,
      role: 'USER',
      content: text,
      cards: [],
      escalationOffered: false,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    setTyping(true);

    try {
      const sess = await ensureSession();
      const res = await sendChatMessage(sess.id, text, accessToken, sess.token);
      setMessages((prev) => [...prev, res.reply]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setLastFailedText(text);
      if (err instanceof ApiError && (err.status === 503 || err.status === 429)) {
        setError(`${err.message}. You can request a callback below.`);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to send message.');
      }
    } finally {
      setTyping(false);
    }
  }

  function handleOpenTalkToPerson() {
    openCallbackModal({
      source: 'CHATBOT',
      topic: 'Chatbot callback request',
      chatSessionId: sessionId,
      chatGuestToken: guestToken,
    });
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-5 sm:right-5">
      {!open ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Chat with us"
          title="Chat with us"
          className={`lgh-interactive inline-flex items-center justify-center rounded-full bg-[var(--color-brand-orange)] font-bold text-white shadow-lg hover:opacity-95 ${
            compactLauncher ? 'h-12 w-12' : 'min-h-[48px] gap-2 px-5 text-sm'
          }`}
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          {!compactLauncher && <span>Chat with us</span>}
        </button>
      ) : (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lgh-chat-title"
          tabIndex={-1}
          className="flex h-[min(78vh,560px)] w-[min(calc(100vw-2rem),380px)] flex-col overflow-hidden rounded-2xl border border-[var(--color-card-border)] bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between bg-[var(--color-brand-orange)] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <img src="/brand/badge.png" alt="Let Get Home badge" className="h-6 w-6 rounded-full bg-white p-0.5 object-contain" />
              <div>
                <h2 id="lgh-chat-title" className="text-sm font-extrabold">
                  Let Get Home Assistant
                </h2>
                <p className="text-[11px] text-white/90">Ask about stays, policies, or bookings</p>
              </div>
            </div>
            <button
              type="button"
              onClick={closePanel}
              aria-label="Close chat panel"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--color-cream-page)] p-4">
            {messages.length === 0 && (
              <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-3 text-xs text-[var(--color-ink-muted)]">
                Hi! Ask me to find hourly or daily stays in Kerala, explain cancellation rules, check your bookings, or connect you with our team.
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'USER' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'USER'
                      ? 'bg-[var(--color-dark-panel)] text-white'
                      : 'border border-[var(--color-card-border)] bg-white text-[var(--color-ink)]'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.content}</p>
                </div>
                {msg.role !== 'USER' && (
                  <div className="w-full max-w-[90%]">
                    <ChatMessageCards
                      cards={msg.cards}
                      escalationOffered={msg.escalationOffered}
                      onTalkToPerson={handleOpenTalkToPerson}
                    />
                  </div>
                )}
              </div>
            ))}

            {typing && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-card-border)] bg-white px-3 py-2 text-xs text-[var(--color-ink-muted)]" aria-live="polite">
                <span>Typing...</span>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700" role="alert">
                <p>{error}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {lastFailedText && (
                    <button
                      type="button"
                      onClick={() => void dispatchMessage(lastFailedText)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded bg-red-700 px-2.5 font-semibold text-white"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenTalkToPerson}
                    className="min-h-[32px] rounded border border-[var(--color-brand-orange)] bg-white px-2.5 font-semibold text-[var(--color-brand-orange)]"
                  >
                    Request callback
                  </button>
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          <div className="border-t border-[var(--color-divider)] bg-white px-3 py-2">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={typing}
                  onClick={() => void dispatchMessage(chip)}
                  className="rounded-full border border-[var(--color-card-border)] bg-[var(--color-cream-chip)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)] disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void dispatchMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question..."
                aria-label="Chat message"
                className="min-h-[40px] flex-1 rounded-lg border border-[var(--color-input-border)] px-3 text-xs"
              />
              <button
                type="submit"
                disabled={typing || !input.trim()}
                aria-label="Send message"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg bg-[var(--color-brand-orange)] text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <p className="mt-1.5 text-[10px] text-[var(--color-ink-muted)]">
              Guidance only — verify prices and policies before booking.
              {SHOW_TODO ? ' (TODO-confirm: AI/FAQ copy)' : ''}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
