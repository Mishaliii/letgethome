'use client';

import { PhoneCall, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { submitCallbackRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';
import { confirmChatCallback } from '../../lib/chat-api';
import { useDialogFocusTrap } from './dialog-focus';
import { useSupport } from './SupportContext';

export function CallbackModal() {
  const { accessToken, user } = useAuth();
  const { modalOpen, modalOptions, closeCallbackModal, setLastChatReply } = useSupport();
  const panelRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [topic, setTopic] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  useDialogFocusTrap(modalOpen, panelRef, closeCallbackModal);

  useEffect(() => {
    if (!modalOpen) return;
    setName(user?.name ?? '');
    setPhone(user?.phone ?? '');
    setCity(modalOptions?.city ?? '');
    setTopic(modalOptions?.topic ?? '');
    setPreferredTime('');
    setSent(false);
    setError('');
  }, [modalOpen, modalOptions, user]);

  if (!modalOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (modalOptions?.chatSessionId) {
        const res = await confirmChatCallback(
          modalOptions.chatSessionId,
          {
            name: name.trim(),
            phone: phone.trim(),
            city: city.trim() || undefined,
            preferredTime: preferredTime.trim() || undefined,
            topic: topic.trim() || undefined,
          },
          accessToken,
          modalOptions.chatGuestToken,
        );
        setLastChatReply(res.reply);
      } else {
        await submitCallbackRequest({
          name: name.trim(),
          phone: phone.trim(),
          city: city.trim() || undefined,
          topic: [topic.trim(), preferredTime.trim() ? `Preferred: ${preferredTime.trim()}` : '']
            .filter(Boolean)
            .join(' · ') || undefined,
          source: modalOptions?.source ?? 'HOME_FORM',
        });
      }
      setSent(true);
      modalOptions?.onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit callback request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCallbackModal();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="callback-modal-title"
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl border border-[var(--color-card-border)] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-[var(--color-brand-orange)]">
            <PhoneCall className="h-5 w-5" aria-hidden="true" />
            <h2 id="callback-modal-title" className="text-lg font-extrabold text-[var(--color-ink)]">
              Request a callback
            </h2>
          </div>
          <button
            type="button"
            onClick={closeCallbackModal}
            aria-label="Close callback dialog"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--color-input-border)] text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
          Share your phone number and our stay coordinator will get back to you.
        </p>

        {sent ? (
          <div className="mt-5 space-y-4">
            <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-800">
              Callback request received. Our team will reach out shortly.
            </p>
            <button
              type="button"
              onClick={closeCallbackModal}
              className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-semibold text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              aria-label="Callback name"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
            <input
              type="tel"
              required
              minLength={7}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number"
              aria-label="Callback phone number"
              className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (e.g. Kochi)"
                aria-label="Callback city"
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
              <input
                type="text"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                placeholder="Preferred time"
                aria-label="Preferred callback time"
                className="min-h-[44px] w-full rounded-lg border border-[var(--color-input-border)] px-3 text-sm"
              />
            </div>
            <textarea
              rows={2}
              maxLength={200}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="How can we help? (optional)"
              aria-label="Callback note"
              className="w-full rounded-lg border border-[var(--color-input-border)] p-3 text-sm"
            />
            {error && <p className="text-xs font-medium text-red-600" role="alert">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Confirm callback request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
