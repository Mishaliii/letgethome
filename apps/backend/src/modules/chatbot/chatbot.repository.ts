import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { sanitizePlainText } from './plain-text.util.js';

@Injectable()
export class ChatbotRepository {
  constructor(private readonly prisma: PrismaService) {}

  createSession(data: { userId: string | null; guestTokenHash: string | null }) {
    return this.prisma.client.chatSession.create({
      data: { userId: data.userId, guestToken: data.guestTokenHash },
    });
  }

  findSessionById(id: string) {
    return this.prisma.client.chatSession.findUnique({ where: { id } });
  }

  countUserMessagesByIpSince(requestIp: string, since: Date): Promise<number> {
    return this.prisma.client.chatMessage.count({
      where: { role: 'USER', requestIp, createdAt: { gte: since } },
    });
  }

  countUserMessagesBySessionSince(sessionId: string, since: Date): Promise<number> {
    return this.prisma.client.chatMessage.count({
      where: { role: 'USER', sessionId, createdAt: { gte: since } },
    });
  }

  listMessages(sessionId: string, limit = 50) {
    return this.prisma.client.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
  }

  addMessage(data: {
    sessionId: string;
    role: 'USER' | 'ASSISTANT' | 'TOOL';
    content: string;
    requestIp?: string | null;
    meta?: Record<string, unknown>;
  }) {
    return this.prisma.client.chatMessage.create({
      data: {
        sessionId: data.sessionId,
        role: data.role,
        content: sanitizePlainText(data.content),
        ...(data.requestIp ? { requestIp: data.requestIp } : {}),
        toolCallsJson: data.meta ? (data.meta as Prisma.InputJsonValue) : undefined,
      },
    });
  }

  listActiveFaqs() {
    return this.prisma.client.faqEntry.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    });
  }

  listAllFaqs() {
    return this.prisma.client.faqEntry.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    });
  }

  createFaq(data: { slug: string; category: string; question: string; answer: string; sortOrder?: number }) {
    return this.prisma.client.faqEntry.create({
      data: {
        slug: data.slug.trim().toLowerCase(),
        category: sanitizePlainText(data.category),
        question: sanitizePlainText(data.question),
        answer: sanitizePlainText(data.answer),
        sortOrder: data.sortOrder ?? 0,
      },
    });
  }

  updateFaq(
    id: string,
    data: { category?: string; question?: string; answer?: string; isActive?: boolean; sortOrder?: number },
  ) {
    return this.prisma.client.faqEntry.update({
      where: { id },
      data: {
        ...(data.category !== undefined ? { category: sanitizePlainText(data.category) } : {}),
        ...(data.question !== undefined ? { question: sanitizePlainText(data.question) } : {}),
        ...(data.answer !== undefined ? { answer: sanitizePlainText(data.answer) } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      },
    });
  }

  deleteFaq(id: string) {
    return this.prisma.client.faqEntry.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    });
  }

  async getPolicySettings() {
    const keys = [
      'chat_enabled',
      'chat_daily_ip_cap',
      'chat_transcript_retention_days',
      'gst_rate_bps',
      'hold_window_minutes',
      'cleaning_buffer_minutes',
      'daily_checkin_time',
      'daily_checkout_time',
    ];
    const rows = await this.prisma.client.adminSetting.findMany({ where: { key: { in: keys } } });
    return new Map(rows.map((r) => [r.key, r.value]));
  }

  listUserBookings(userId: string) {
    return this.prisma.client.booking.findMany({
      where: { guestId: userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        referenceCode: true,
        status: true,
        bookingType: true,
        totalAmountPaise: true,
        room: { select: { property: { select: { name: true } } } },
      },
    });
  }

  createCallback(data: {
    userId: string | null;
    name: string;
    phone: string;
    preferredTime: string | null;
    city: string | null;
    topic: string | null;
  }) {
    return this.prisma.client.callback.create({
      data: {
        userId: data.userId,
        name: sanitizePlainText(data.name),
        phone: sanitizePlainText(data.phone),
        preferredTime: data.preferredTime ? sanitizePlainText(data.preferredTime) : null,
        city: data.city ? sanitizePlainText(data.city) : null,
        topic: data.topic ? sanitizePlainText(data.topic) : null,
        source: 'CHATBOT',
        status: 'NEW',
      },
    });
  }

  async deleteExpiredSessions(cutoff: Date): Promise<number> {
    const res = await this.prisma.client.chatSession.deleteMany({
      where: { updatedAt: { lt: cutoff } },
    });
    return res.count;
  }
}
