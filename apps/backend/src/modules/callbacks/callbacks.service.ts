import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { AdminCallbacksResponse, CallbackItem, CallbackStatusType, CreateCallbackResponse } from '@letgethome/types';
import { DbRateLimitService } from '../../common/db-rate-limit.service.js';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { AuditService } from '../audit/audit.service.js';
import { CallbacksRepository } from './callbacks.repository.js';

const CALLBACK_WINDOW_SECONDS = 15 * 60;
const CALLBACK_MAX_PER_PHONE = 3; // TODO-confirm
const CALLBACK_MAX_PER_IP = 10; // TODO-confirm

enum CallbackSourceInput {
  HOME_FORM = 'HOME_FORM',
  FOOTER = 'FOOTER',
  CHATBOT = 'CHATBOT',
}

enum CallbackStatusInput {
  NEW = 'NEW',
  CALLED = 'CALLED',
  CONTACTED = 'CONTACTED',
  CLOSED = 'CLOSED',
}

export class CreateCallbackDto {
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsString() @MinLength(7) @MaxLength(20) phone!: string;
  @IsOptional() @IsString() @MaxLength(80) preferredTime?: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsString() @MaxLength(200) topic?: string;
  @IsOptional() @IsEnum(CallbackSourceInput) source?: CallbackSourceInput;
}

export class ListCallbacksQueryDto {
  @IsOptional() @IsEnum(CallbackStatusInput) status?: CallbackStatusInput;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit = 20;
}

export class UpdateCallbackDto {
  @IsOptional() @IsEnum(CallbackStatusInput) status?: CallbackStatusInput;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

@Injectable()
export class CallbacksService {
  constructor(
    private readonly repo: CallbacksRepository,
    private readonly events: EventEmitter2,
    private readonly rateLimit: DbRateLimitService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateCallbackDto, requestIp = 'unknown'): Promise<CreateCallbackResponse> {
    await this.rateLimit.consume(
      'callbacks_ip',
      requestIp,
      CALLBACK_MAX_PER_IP,
      CALLBACK_WINDOW_SECONDS,
      'Too many callback requests from this IP',
    );

    const phone = sanitizePlainText(dto.phone).slice(0, 20);
    const recentPhoneCount = await this.repo.countRecentByPhone(
      phone,
      new Date(Date.now() - CALLBACK_WINDOW_SECONDS * 1000),
    );
    if (recentPhoneCount >= CALLBACK_MAX_PER_PHONE) {
      throw new HttpException('Too many callback requests for this phone number', HttpStatus.TOO_MANY_REQUESTS);
    }

    const row = await this.repo.create({
      name: sanitizePlainText(dto.name).slice(0, 80),
      phone,
      preferredTime: dto.preferredTime ? sanitizePlainText(dto.preferredTime).slice(0, 80) || null : null,
      city: dto.city ? sanitizePlainText(dto.city).slice(0, 60) || null : null,
      topic: dto.topic ? sanitizePlainText(dto.topic).slice(0, 200) || null : null,
      source: dto.source ?? 'HOME_FORM',
    });

    this.events.emit('callback.created', {
      callbackId: row.id,
      name: row.name,
      phone: row.phone,
      preferredTime: row.preferredTime,
      city: row.city,
      topic: row.topic,
    });

    return {
      id: row.id,
      status: row.status as CallbackStatusType,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async list(query: ListCallbacksQueryDto): Promise<AdminCallbacksResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.repo.list({
      status: query.status,
      page,
      limit,
    });
    return {
      items: items.map((c) => ({
        id: c.id,
        userId: c.userId,
        name: c.name,
        phone: c.phone,
        preferredTime: c.preferredTime,
        city: c.city,
        topic: c.topic,
        source: c.source,
        status: c.status as CallbackStatusType,
        notes: c.notes,
        createdAt: c.createdAt.toISOString(),
      })),
      total,
      page,
      limit,
    };
  }

  async update(id: string, dto: UpdateCallbackDto, adminUserId?: string): Promise<CallbackItem> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Callback request not found');
    const updated = await this.repo.update(id, {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.notes !== undefined
        ? { notes: sanitizePlainText(dto.notes).slice(0, 500) || null }
        : {}),
    });
    if (adminUserId) {
      await this.audit.record({
        actorId: adminUserId,
        action: 'ADMIN_CALLBACK_UPDATED',
        entityType: 'Callback',
        entityId: id,
        metadata: { status: updated.status },
      });
    }
    return {
      id: updated.id,
      userId: updated.userId,
      name: updated.name,
      phone: updated.phone,
      preferredTime: updated.preferredTime,
      city: updated.city,
      topic: updated.topic,
      source: updated.source,
      status: updated.status as CallbackStatusType,
      notes: updated.notes,
      createdAt: updated.createdAt.toISOString(),
    };
  }
}
