'use client';

import type {
  AdminChatSessionItem,
  AdminReviewItem,
  CallbackItem,
  CallbackStatusType,
  FaqItem,
} from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminReviewsModerationCard } from '../../../components/admin/AdminReviewsModerationCard';
import { AdminShell } from '../../../components/admin/AdminShell';
import { ConfirmActionModal, type ConfirmActionConfig } from '../../../components/admin/ConfirmActionModal';
import {
  createAdminFaq,
  deleteAdminFaq,
  fetchAdminCallbacks,
  fetchAdminChatSessions,
  fetchAdminFaqs,
  fetchAdminReviews,
  updateAdminCallback,
} from '../../../lib/admin-ops-api';
import { useAuth } from '../../../lib/auth-store';

export default function AdminSupportPage() {
  const { accessToken, user } = useAuth();
  const [callbacks, setCallbacks] = useState<CallbackItem[]>([]);
  const [cbStatusFilter, setCbStatusFilter] = useState<string>('');
  const [chats, setChats] = useState<AdminChatSessionItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [cbNotes, setCbNotes] = useState<Record<string, string>>({});
  const [faqCategory, setFaqCategory] = useState('Booking');
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [confirmCfg, setConfirmCfg] = useState<ConfirmActionConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      const [cbRes, chatList, faqList, reviewList] = await Promise.all([
        fetchAdminCallbacks(accessToken, (cbStatusFilter || undefined) as CallbackStatusType | undefined),
        fetchAdminChatSessions(accessToken),
        fetchAdminFaqs(accessToken),
        fetchAdminReviews(accessToken),
      ]);
      setCallbacks(cbRes.items);
      setChats(chatList);
      setFaqs(faqList);
      setReviews(reviewList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support workspace.');
    }
  }, [accessToken, cbStatusFilter, user?.role]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function runAction(label: string, fn: () => Promise<unknown>) {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(label);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  return (
    <AdminShell title="Support queue, transcripts & FAQs" subtitle="Handle callback enquiries, review chatbot transcripts, moderate guest reviews, and manage FAQs.">
      <div className="space-y-7">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Callbacks ({callbacks.length})</h2>
            <select
              aria-label="Filter callbacks by status"
              value={cbStatusFilter}
              onChange={(e) => setCbStatusFilter(e.target.value)}
              className="min-h-[34px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
            >
              <option value="">All statuses</option>
              <option value="NEW">NEW</option>
              <option value="CALLED">CALLED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>
          {callbacks.map((cb) => (
            <div key={cb.id} className="space-y-2 rounded-lg bg-[var(--color-cream-page)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><strong>{cb.name}</strong> · {cb.phone} · {cb.city || 'Kerala'} · {cb.status}</span>
                <div className="flex flex-wrap gap-1.5">
                  {(['NEW', 'CALLED', 'CLOSED'] as CallbackStatusType[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => void runAction(`Callback marked ${st}.`, () => updateAdminCallback(cb.id, { status: st, notes: cbNotes[cb.id] ?? cb.notes ?? undefined }, accessToken!))}
                      className="rounded border bg-white px-2 py-1 font-semibold"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              {cb.topic && <p className="text-[var(--color-ink-muted)]">Topic: {cb.topic}</p>}
              <input
                type="text"
                placeholder="Admin note"
                value={cbNotes[cb.id] ?? cb.notes ?? ''}
                onChange={(e) => setCbNotes((p) => ({ ...p, [cb.id]: e.target.value }))}
                className="min-h-[34px] w-full rounded border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
              />
            </div>
          ))}
        </section>

        {accessToken && (
          <AdminReviewsModerationCard
            reviews={reviews}
            accessToken={accessToken}
            onAction={runAction}
            onConfirmAction={setConfirmCfg}
          />
        )}

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Chatbot FAQs ({faqs.length})</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const slug = `${faqCategory}-${faqQ}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56);
              void runAction('FAQ added.', () => createAdminFaq({ slug: slug || `faq-${Date.now()}`, category: faqCategory, question: faqQ, answer: faqA }, accessToken!));
              setFaqQ('');
              setFaqA('');
            }}
            className="grid grid-cols-1 gap-2 sm:grid-cols-4"
          >
            <input type="text" required value={faqCategory} onChange={(e) => setFaqCategory(e.target.value)} placeholder="Category" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <input type="text" required minLength={5} value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="Question" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <input type="text" required minLength={5} value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="Plain-text answer" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-brand-orange)] text-xs font-bold text-white">Add FAQ</button>
          </form>
          {faqs.map((f) => (
            <div key={f.id} className="flex items-start justify-between gap-2 rounded-lg bg-[var(--color-cream-page)] p-3 text-xs">
              <div>
                <p className="font-bold">[{f.category}] {f.question}</p>
                <p className="text-[var(--color-ink-muted)]">{f.answer}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setConfirmCfg({
                    title: 'Remove FAQ entry',
                    description: `Soft-delete "${f.question}" so the assistant stops serving it?`,
                    confirmLabel: 'Remove FAQ',
                    onConfirm: () => runAction('FAQ removed.', () => deleteAdminFaq(f.id, accessToken!)),
                  })
                }
                className="font-bold text-red-700 underline"
              >
                Remove
              </button>
            </div>
          ))}
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Recent chat transcripts ({chats.length})</h2>
          {chats.slice(0, 10).map((s) => (
            <div key={s.id} className="rounded-lg bg-[var(--color-cream-page)] p-3 text-xs">
              <p className="font-bold">{s.user?.email ?? 'Guest session'} · {s.messages.length} msgs {s.escalated ? '· Escalated' : ''}</p>
              <div className="mt-1.5 space-y-1 text-[var(--color-ink-muted)]">
                {s.messages.slice(-4).map((m) => (
                  <p key={m.id}><strong>{m.role}:</strong> {m.content}</p>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>

      <ConfirmActionModal config={confirmCfg} onClose={() => setConfirmCfg(null)} />
    </AdminShell>
  );
}
