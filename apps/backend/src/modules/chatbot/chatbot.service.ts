import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import crypto from 'node:crypto';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type {
  ChatCard,
  ChatHistoryResponse,
  ChatMessageResponse,
  CreateChatSessionResponse,
  FaqItem,
  SendChatMessageResponse,
} from '@letgethome/types';
import { JOB_QUEUE, type JobQueue } from '../jobs/job-queue.interface.js';
import { CHAT_PROVIDER, type ChatProvider } from './chat-provider.interface.js';
import { ChatbotRepository } from './chatbot.repository.js';
import { ChatbotToolsService } from './chatbot-tools.service.js';

const CHAT_WINDOW_MS = 10 * 60_000;
const CHAT_MAX_PER_IP = 20;
const CHAT_MAX_PER_SESSION = 15;
export const CHAT_CLEANUP_JOB = 'CHAT_CLEANUP';

export class ConfirmedCallbackDto {
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsString() @MinLength(7) @MaxLength(20) phone!: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsString() @MaxLength(80) preferredTime?: string;
  @IsOptional() @IsString() @MaxLength(200) topic?: string;
}

export class SendChatMessageDto {
  @IsString() @MinLength(1) @MaxLength(500) content!: string;
  @IsOptional() @ValidateNested() @Type(() => ConfirmedCallbackDto) confirmedCallback?: ConfirmedCallbackDto;
}

export class CreateFaqDto {
  @IsString() @MinLength(2) @MaxLength(60) slug!: string;
  @IsString() @MinLength(2) @MaxLength(60) category!: string;
  @IsString() @MinLength(5) @MaxLength(200) question!: string;
  @IsString() @MinLength(5) @MaxLength(1000) answer!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
}

export class UpdateFaqDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(60) category?: string;
  @IsOptional() @IsString() @MinLength(5) @MaxLength(200) question?: string;
  @IsOptional() @IsString() @MinLength(5) @MaxLength(1000) answer?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
}

@Injectable()
export class ChatbotService implements OnModuleInit {
  private readonly ipHits = new Map<string, number[]>();
  private readonly sessionHits = new Map<string, number[]>();

  constructor(
    private readonly repo: ChatbotRepository,
    private readonly tools: ChatbotToolsService,
    @Inject(CHAT_PROVIDER) private readonly provider: ChatProvider,
    @Inject(JOB_QUEUE) private readonly jobQueue: JobQueue,
  ) {}

  onModuleInit(): void {
    this.jobQueue.registerHandler(CHAT_CLEANUP_JOB, async () => {
      const map = await this.repo.getPolicySettings();
      const days = Number(map.get('chat_transcript_retention_days') ?? 30);
      const cutoff = new Date(Date.now() - days * 86_400_000);
      await this.repo.deleteExpiredSessions(cutoff);
    });
  }

  private enforceWindow(store: Map<string, number[]>, key: string, max: number, label: string): void {
    const now = Date.now();
    const recent = (store.get(key) ?? []).filter((ts) => ts >= now - CHAT_WINDOW_MS);
    if (recent.length >= max) {
      throw new HttpException(`Too many chat messages (${label} limit reached)`, HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    store.set(key, recent);
  }

  private async verifySessionAccess(sessionId: string, userId: string | null, guestToken?: string) {
    const session = await this.repo.findSessionById(sessionId);
    if (!session) throw new NotFoundException('Chat session not found');
    if (session.userId) {
      if (!userId || session.userId !== userId) {
        throw new ForbiddenException('You do not have access to this chat session');
      }
    } else if (session.guestToken && session.guestToken !== guestToken) {
      throw new ForbiddenException('Valid x-guest-token is required for this guest session');
    }
    return session;
  }

  private toMessageDto(row: {
    id: string;
    role: string;
    content: string;
    toolCallsJson: unknown;
    createdAt: Date;
  }): ChatMessageResponse {
    const meta = (row.toolCallsJson ?? {}) as { cards?: ChatCard[]; escalationOffered?: boolean };
    return {
      id: row.id,
      role: row.role as 'USER' | 'ASSISTANT' | 'TOOL',
      content: row.content,
      cards: Array.isArray(meta.cards) ? meta.cards : [],
      escalationOffered: Boolean(meta.escalationOffered),
      createdAt: row.createdAt.toISOString(),
    };
  }

  async createSession(userId: string | null): Promise<CreateChatSessionResponse> {
    const guestToken = userId ? null : crypto.randomBytes(24).toString('hex');
    const session = await this.repo.createSession({ userId, guestToken });
    return {
      sessionId: session.id,
      guestToken,
      createdAt: session.createdAt.toISOString(),
    };
  }

  async sendMessage(
    sessionId: string,
    dto: SendChatMessageDto,
    userId: string | null,
    guestToken: string | undefined,
    ip: string,
  ): Promise<SendChatMessageResponse> {
    await this.verifySessionAccess(sessionId, userId, guestToken);
    this.enforceWindow(this.ipHits, ip, CHAT_MAX_PER_IP, 'IP');
    this.enforceWindow(this.sessionHits, sessionId, CHAT_MAX_PER_SESSION, 'session');

    const prior = await this.repo.listMessages(sessionId, 20);
    let consecutiveMisses = 0;
    for (let i = prior.length - 1; i >= 0; i--) {
      if (prior[i].role !== 'ASSISTANT') continue;
      const meta = (prior[i].toolCallsJson ?? {}) as { unanswered?: boolean };
      if (meta.unanswered) consecutiveMisses++;
      else break;
    }

    await this.repo.addMessage({
      sessionId,
      role: 'USER',
      content: dto.content.trim(),
    });

    const result = await this.provider.reply(
      {
        sessionId,
        userId,
        history: prior
          .filter((m) => m.role === 'USER' || m.role === 'ASSISTANT')
          .map((m) => ({ role: m.role as 'USER' | 'ASSISTANT', content: m.content })),
        userMessage: dto.content.trim(),
        consecutiveMisses,
        confirmedCallback: dto.confirmedCallback,
      },
      this.tools,
    );

    const assistantRow = await this.repo.addMessage({
      sessionId,
      role: 'ASSISTANT',
      content: result.text,
      meta: {
        cards: result.cards,
        unanswered: result.unanswered,
        escalationOffered: result.escalationOffered,
      },
    });

    return {
      sessionId,
      reply: this.toMessageDto(assistantRow),
    };
  }

  async getHistory(sessionId: string, userId: string | null, guestToken?: string): Promise<ChatHistoryResponse> {
    await this.verifySessionAccess(sessionId, userId, guestToken);
    const rows = await this.repo.listMessages(sessionId, 50);
    return {
      sessionId,
      messages: rows.map((r) => this.toMessageDto(r)),
    };
  }

  listActiveFaqs(): Promise<FaqItem[]> {
    return this.repo.listActiveFaqs();
  }

  listAllFaqs(): Promise<FaqItem[]> {
    return this.repo.listAllFaqs();
  }

  createFaq(dto: CreateFaqDto): Promise<FaqItem> {
    return this.repo.createFaq(dto);
  }

  async updateFaq(id: string, dto: UpdateFaqDto): Promise<FaqItem> {
    return this.repo.updateFaq(id, dto);
  }

  async deleteFaq(id: string): Promise<{ deleted: true }> {
    await this.repo.deleteFaq(id);
    return { deleted: true };
  }
}
