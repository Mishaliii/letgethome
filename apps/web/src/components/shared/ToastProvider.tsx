'use client';

import { CheckCircle2, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

const ToastContext = createContext<{ showToast: (message: string, tone?: ToastItem['tone']) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-20 z-50 flex w-[min(calc(100vw-2rem),340px)] flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`lgh-toast-in pointer-events-auto flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
              t.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : t.tone === 'success'
                  ? 'border-green-200 bg-green-50 text-green-900'
                  : 'border-[var(--color-card-border)] bg-white text-[var(--color-ink)]'
            }`}
          >
            <span className="flex items-center gap-2">
              {t.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
              ) : (
                <Info className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
              )}
              <span>{t.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              aria-label="Dismiss notification"
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
