import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface AuditEntryInput {
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(entry: AuditEntryInput) {
    try {
      return await this.prisma.client.auditLog.create({
        data: {
          actorId: entry.actorId ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          metadata: (entry.metadata ?? {}) as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003' && entry.actorId) {
        return this.prisma.client.auditLog.create({
          data: {
            actorId: null,
            action: entry.action,
            entityType: entry.entityType,
            entityId: entry.entityId,
            metadata: { ...(entry.metadata ?? {}), actorIdRef: entry.actorId } as Prisma.InputJsonValue,
          },
        });
      }
      throw err;
    }
  }
}
