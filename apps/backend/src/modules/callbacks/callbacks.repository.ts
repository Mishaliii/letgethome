import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CallbacksRepository {
  constructor(private readonly prisma: PrismaService) {}

  countRecentByPhone(phone: string, since: Date) {
    return this.prisma.client.callback.count({
      where: { phone, createdAt: { gte: since } },
    });
  }

  create(data: {
    name: string;
    phone: string;
    preferredTime: string | null;
    city: string | null;
    topic: string | null;
    source: 'HOME_FORM' | 'FOOTER' | 'CHATBOT';
  }) {
    return this.prisma.client.callback.create({
      data: {
        name: data.name,
        phone: data.phone,
        preferredTime: data.preferredTime,
        city: data.city,
        topic: data.topic,
        source: data.source,
        status: 'NEW',
      },
    });
  }

  async list(params: { status?: 'NEW' | 'CALLED' | 'CONTACTED' | 'CLOSED'; page: number; limit: number }) {
    const where = params.status ? { status: params.status } : {};
    const [items, total] = await Promise.all([
      this.prisma.client.callback.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      this.prisma.client.callback.count({ where }),
    ]);
    return { items, total };
  }

  findById(id: string) {
    return this.prisma.client.callback.findUnique({ where: { id } });
  }

  update(id: string, data: { status?: 'NEW' | 'CALLED' | 'CONTACTED' | 'CLOSED'; notes?: string | null }) {
    return this.prisma.client.callback.update({
      where: { id },
      data,
    });
  }
}
