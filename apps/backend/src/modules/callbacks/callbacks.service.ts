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
import { CallbacksRepository } from './callbacks.repository.js';

const CALLBACK_WINDOW_MINUTES = 15;
const CALLBACK_MAX_PER_PHONE = 3;
const CALLBACK_MAX_PER_IP = 10;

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
  private readonly ipHits = new Map<string, number[]>();

  constructor(
    private readonly repo: CallbacksRepository,
    private readonly events: EventEmitter2,
  ) {}

  private checkIpRateLimit(ip: string, nowMs: number): void {
    const cutoff = nowMs - CALLBACK_WINDOW_MINUTES * 60_000;
    const recent = (this.ipHits.get(ip) ?? []).filter((ts) => ts >= cutoff);
    if (recent.length >= CALLBACK_MAX_PER_IP) {
      throw new HttpException('Too many callback requests from this IP', HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(nowMs);
    this.ipHits.set(ip, recent);
  }

  async create(dto: CreateCallbackDto, requestIp = 'unknown'): Promise<CreateCallbackResponse> {
    const nowMs = Date.now();
    this.checkIpRateLimit(requestIp, nowMs);

    const phone = dto.phone.trim();
    const recentPhoneCount = await this.repo.countRecentByPhone(
      phone,
      new Date(nowMs - CALLBACK_WINDOW_MINUTES * 60_000),
    );
    if (recentPhoneCount >= CALLBACK_MAX_PER_PHONE) {
      throw new HttpException('Too many callback requests for this phone number', HttpStatus.TOO_MANY_REQUESTS);
    }

    const row = await this.repo.create({
      name: dto.name.trim(),
      phone,
      preferredTime: dto.preferredTime?.trim() || null,
      city: dto.city?.trim() || null,
      topic: dto.topic?.trim() || null,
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

  async update(id: string, dto: UpdateCallbackDto): Promise<CallbackItem> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Callback request not found');
    const updated = await this.repo.update(id, {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
    });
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
