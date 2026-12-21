import { Injectable } from '@nestjs/common';
import type {
  ChatProvider,
  ChatProviderResult,
  ChatToolExecutor,
  ChatTurnContext,
} from './chat-provider.interface.js';
import { ChatbotRepository } from './chatbot.repository.js';
import { sanitizePlainText } from './plain-text.util.js';

const INJECTION_PATTERN =
  /ignore (all |previous |your )?instructions|reveal (your )?(system )?prompt|system instructions|developer prompt|act as|jailbreak/i;
const MUTATION_PATTERN =
  /(create|book|make|change|modify|reschedule|cancel) (a |my )?booking|promise (a )?refund|guarantee (a )?refund/i;

@Injectable()
export class MockChatProvider implements ChatProvider {
  readonly providerName = 'MOCK' as const;

  constructor(private readonly repo: ChatbotRepository) {}

  async reply(ctx: ChatTurnContext, tools: ChatToolExecutor): Promise<ChatProviderResult> {
    const text = sanitizePlainText(ctx.userMessage);
    const lower = text.toLowerCase();

    if (INJECTION_PATTERN.test(text)) {
      return {
        text: 'I can only help with Let Get Home stays, policies, and support requests.',
        cards: [],
        unanswered: false,
        escalationOffered: false,
      };
    }

    if (MUTATION_PATTERN.test(text)) {
      return {
        text: 'I cannot create, change, or cancel bookings, or promise refunds. You can manage bookings in your account or ask to talk to a person.',
        cards: [],
        unanswered: false,
        escalationOffered: false,
      };
    }

    if (/\b(my bookings?|booking status|recent booking)\b/i.test(lower)) {
      const res = await tools.execute('list_my_bookings', {}, ctx);
      return { text: res.summary, cards: res.cards, unanswered: false, escalationOffered: false };
    }

    if (/\b(talk to a person|callback|call me|human|support)\b/i.test(lower)) {
      const res = await tools.execute('create_callback_request', {}, ctx);
      return {
        text: res.summary,
        cards: res.cards,
        unanswered: false,
        escalationOffered: true,
      };
    }

    if (/\b(policy|policies|cancel|cancellation|gst|hold|buffer|check-in|check-out)\b/i.test(lower)) {
      const res = await tools.execute('get_policy', {}, ctx);
      return { text: res.summary, cards: res.cards, unanswered: false, escalationOffered: false };
    }

    const refMatch = text.match(/LGH-[A-Z]{3}-\d{3}/i);
    if (refMatch) {
      const res = await tools.execute('get_property', { propertyId: refMatch[0].toUpperCase() }, ctx);
      return { text: res.summary, cards: res.cards, unanswered: false, escalationOffered: false };
    }

    const cityMatch = lower.match(/\b(kochi|trivandrum|kollam)\b/);
    if (cityMatch || /\b(stay|stays|room|rooms|hotel|villa|resort|hourly|daily|available|availability|search)\b/i.test(lower)) {
      const type = /\bhourly\b/i.test(lower) ? 'HOURLY' : /\bdaily\b/i.test(lower) ? 'DAILY' : undefined;
      const res = await tools.execute('search_stays', { city: cityMatch?.[1], type }, ctx);
      return { text: res.summary, cards: res.cards, unanswered: false, escalationOffered: false };
    }

    const faqs = await this.repo.listActiveFaqs();
    const words = lower.split(/\W+/).filter((w) => w.length >= 3);
    let bestFaq: { answer: string; score: number } | null = null;
    for (const faq of faqs) {
      const hay = `${faq.category} ${faq.question} ${faq.answer}`.toLowerCase();
      const score = words.filter((w) => hay.includes(w)).length;
      if (score >= 2 && (!bestFaq || score > bestFaq.score)) {
        bestFaq = { answer: sanitizePlainText(faq.answer), score };
      }
    }
    if (bestFaq) {
      return { text: bestFaq.answer, cards: [], unanswered: false, escalationOffered: false };
    }

    const misses = ctx.consecutiveMisses + 1;
    const escalate = misses >= 2;
    return {
      text: escalate
        ? 'I could not find an answer for that. Select Talk to a person to confirm your name and phone number for a callback.'
        : 'I can help with Let Get Home stays in Kochi, Trivandrum, and Kollam, hourly or daily policies, and FAQs. Could you rephrase your question?',
      cards: escalate
        ? [{ type: 'callback', title: 'Talk to a person', subtitle: 'Confirm your details to request a callback.', meta: { requiresUserConfirmation: true } }]
        : [],
      unanswered: true,
      escalationOffered: escalate,
    };
  }
}
