'use client';

import type { ChatMessageResponse } from '@letgethome/types';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

export interface OpenCallbackOptions {
  source: 'HOME_FORM' | 'FOOTER' | 'CHATBOT';
  topic?: string;
  city?: string;
  chatSessionId?: string | null;
  chatGuestToken?: string | null;
  onSuccess?: () => void;
}

interface SupportContextValue {
  modalOpen: boolean;
  modalOptions: OpenCallbackOptions | null;
  lastChatReply: ChatMessageResponse | null;
  setLastChatReply: (reply: ChatMessageResponse) => void;
  openCallbackModal: (opts: OpenCallbackOptions) => void;
  closeCallbackModal: () => void;
}

const SupportContext = createContext<SupportContextValue | null>(null);

export function SupportProvider({ children }: { children: ReactNode }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalOptions, setModalOptions] = useState<OpenCallbackOptions | null>(null);
  const [lastChatReply, setLastChatReply] = useState<ChatMessageResponse | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const openCallbackModal = useCallback((opts: OpenCallbackOptions) => {
    lastTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setModalOptions(opts);
    setModalOpen(true);
  }, []);

  const closeCallbackModal = useCallback(() => {
    setModalOpen(false);
    const trigger = lastTriggerRef.current;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  return (
    <SupportContext.Provider
      value={{
        modalOpen,
        modalOptions,
        lastChatReply,
        setLastChatReply,
        openCallbackModal,
        closeCallbackModal,
      }}
    >
      {children}
    </SupportContext.Provider>
  );
}

export function useSupport() {
  const ctx = useContext(SupportContext);
  if (!ctx) throw new Error('useSupport must be used within SupportProvider');
  return ctx;
}
