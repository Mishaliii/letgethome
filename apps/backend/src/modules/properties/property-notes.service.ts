import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { PropertyNoteResponse } from '@letgethome/types';
import { IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class UpsertPropertyNoteDto {
  @IsString()
  @MaxLength(500)
  note!: string;
}

@Injectable()
export class PropertyNotesService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveActivePropertyId(slugOrId: string): Promise<string> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    const prop = await this.prisma.client.property.findFirst({
      where: {
        status: 'ACTIVE',
        ...(isUuid ? { id: slugOrId } : { referenceCode: { equals: slugOrId, mode: 'insensitive' } }),
      },
      select: { id: true },
    });
    if (!prop) throw new NotFoundException('Property not found');
    return prop.id;
  }

  async getNote(userId: string, slugOrId: string): Promise<PropertyNoteResponse> {
    const propertyId = await this.resolveActivePropertyId(slugOrId);
    const row = await this.prisma.client.propertyNote.findUnique({
      where: { userId_propertyId: { userId, propertyId } },
    });
    return {
      propertyId,
      note: row?.note ?? '',
      updatedAt: row ? row.updatedAt.toISOString() : null,
    };
  }

  async upsertNote(userId: string, slugOrId: string, rawNote: string): Promise<PropertyNoteResponse> {
    const propertyId = await this.resolveActivePropertyId(slugOrId);
    const trimmed = rawNote.trim();
    if (trimmed.length > 500) {
      throw new BadRequestException('Note must be at most 500 characters');
    }
    if (trimmed.length === 0) {
      await this.prisma.client.propertyNote.deleteMany({ where: { userId, propertyId } });
      return { propertyId, note: '', updatedAt: null };
    }
    const saved = await this.prisma.client.propertyNote.upsert({
      where: { userId_propertyId: { userId, propertyId } },
      create: { userId, propertyId, note: trimmed },
      update: { note: trimmed },
    });
    return {
      propertyId,
      note: saved.note,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }
}
