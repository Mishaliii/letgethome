import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class ChatbotRepository {
  constructor(private readonly prisma: PrismaService) {}

  createSession(data: { userId: string | null; guestToken: string | null }) {
    return this.prisma.client.chatSession.create({ data });
  }

  findSessionById(id: string) {
    return this.prisma.client.chatSession.findUnique({ where: { id } });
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
    meta?: Record<string, unknown>;
  }) {
    return this.prisma.client.chatMessage.create({
      data: {
        sessionId: data.sessionId,
        role: data.role,
        content: data.content,
        toolCallsJson: data.meta ? (data.meta as Prisma.InputJsonValue) : undefined,
      },
    });
  }

  listActiveFaqs() {
    return this.prisma.client.faqEntry.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  listAllFaqs() {
    return this.prisma.client.faqEntry.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  createFaq(data: { slug: string; category: string; question: string; answer: string; sortOrder?: number }) {
    return this.prisma.client.faqEntry.create({
      data: {
        slug: data.slug.trim().toLowerCase(),
        category: data.category.trim(),
        question: data.question.trim(),
        answer: data.answer.trim(),
        sortOrder: data.sortOrder ?? 0,
      },
    });
  }

  updateFaq(
    id: string,
    data: { category?: string; question?: string; answer?: string; isActive?: boolean; sortOrder?: number },
  ) {
    return this.prisma.client.faqEntry.update({ where: { id }, data });
  }

  deleteFaq(id: string) {
    return this.prisma.client.faqEntry.delete({ where: { id } });
  }

  searchStays(params: { city?: string; type?: 'HOURLY' | 'DAILY'; limit?: number }) {
    const cityTerm = params.city?.trim();
    return this.prisma.client.property.findMany({
      where: {
        status: 'ACTIVE',
        ...(cityTerm
          ? {
              OR: [
                { city: { slug: { contains: cityTerm, mode: 'insensitive' } } },
                { city: { name: { contains: cityTerm, mode: 'insensitive' } } },
                { area: { name: { contains: cityTerm, mode: 'insensitive' } } },
                { name: { contains: cityTerm, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(params.type
          ? { rooms: { some: { ratePlans: { some: { type: params.type, isActive: true } } } } }
          : {}),
      },
      select: {
        id: true,
        referenceCode: true,
        name: true,
        verified: true,
        city: { select: { name: true, slug: true } },
        area: { select: { name: true } },
        rooms: {
          where: { isActive: true },
          select: {
            ratePlans: {
              where: { isActive: true },
              select: { type: true, slotHours: true, pricePaise: true },
            },
          },
        },
      },
      take: params.limit ?? 4,
    });
  }

  findPropertyByRefOrId(slugOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    return this.prisma.client.property.findFirst({
      where: {
        status: 'ACTIVE',
        ...(isUuid ? { id: slugOrId } : { referenceCode: { equals: slugOrId, mode: 'insensitive' } }),
      },
      select: {
        id: true,
        referenceCode: true,
        name: true,
        verified: true,
        city: { select: { name: true } },
        area: { select: { name: true } },
        rooms: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            maxGuests: true,
            ratePlans: {
              where: { isActive: true },
              select: { type: true, slotHours: true, pricePaise: true },
            },
          },
        },
      },
    });
  }

  async getPolicySettings() {
    const keys = [
      'gst_rate_bps',
      'hold_window_minutes',
      'cleaning_buffer_minutes',
      'daily_checkin_time',
      'daily_checkout_time',
      'hourly_free_cancel_minutes',
      'daily_free_cancel_minutes',
      'chat_transcript_retention_days',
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
        startAt: true,
        endAt: true,
        totalAmountPaise: true,
        room: { select: { property: { select: { name: true, city: { select: { name: true } } } } } },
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
        name: data.name,
        phone: data.phone,
        preferredTime: data.preferredTime,
        city: data.city,
        topic: data.topic,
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
