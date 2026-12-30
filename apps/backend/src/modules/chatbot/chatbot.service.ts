import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import crypto from 'node:crypto';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import type {
  ChatCard,
  ChatHistoryResponse,
  ChatMessageResponse,
  CreateChatSessionResponse,
  FaqItem,
  SendChatMessageResponse,
} from '@letgethome/types';
import { JOB_QUEUE, type JobQueue } from '../jobs/job-queue.interface.js';
import { AuditService } from '../audit/audit.service.js';
import { CHAT_PROVIDER, type ChatProvider } from './chat-provider.interface.js';
import { ChatbotRepository } from './chatbot.repository.js';
import { ChatbotToolsService } from './chatbot-tools.service.js';
import { sanitizePlainText } from './plain-text.util.js';

const CHAT_WINDOW_MS = 10 * 60_000;
const CHAT_DAY_MS = 24 * 60 * 60_000;
const CHAT_MAX_PER_IP = 20;
const CHAT_MAX_PER_SESSION = 15;
const DEFAULT_DAILY_IP_CAP = 100; // TODO-confirm
export const CHAT_CLEANUP_JOB = 'CHAT_CLEANUP';

export class ConfirmCallbackDto {
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsString() @MinLength(7) @MaxLength(20) phone!: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsString() @MaxLength(80) preferredTime?: string;
  @IsOptional() @IsString() @MaxLength(200) topic?: string;
}

export class SendChatMessageDto {
  @IsString() @MinLength(1) @MaxLength(500) content!: string;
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
  constructor(
    private readonly repo: ChatbotRepository,
    private readonly tools: ChatbotToolsService,
    @Inject(CHAT_PROVIDER) private readonly provider: ChatProvider,
    @Inject(JOB_QUEUE) private readonly jobQueue: JobQueue,
    private readonly events: EventEmitter2,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    this.jobQueue.registerHandler(CHAT_CLEANUP_JOB, async () => {
      const map = await this.repo.getPolicySettings();
      const days = Number(map.get('chat_transcript_retention_days') ?? 30);
      const cutoff = new Date(Date.now() - days * 86_400_000);
      await this.repo.deleteExpiredSessions(cutoff);
    });
  }

  private hashGuestToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async getControlSettings() {
    const map = await this.repo.getPolicySettings();
    const envEnabled = process.env.CHAT_ENABLED;
    const settingEnabled = map.get('chat_enabled');
    const enabled = envEnabled === 'false' ? false : settingEnabled === false ? false : true;
    const dailyIpCap = Number(map.get('chat_daily_ip_cap') ?? process.env.CHAT_DAILY_IP_CAP ?? DEFAULT_DAILY_IP_CAP);
    return { enabled, dailyIpCap: Number.isFinite(dailyIpCap) && dailyIpCap > 0 ? dailyIpCap : DEFAULT_DAILY_IP_CAP };
  }

  private async assertChatEnabled(): Promise<number> {
    const { enabled, dailyIpCap } = await this.getControlSettings();
    if (!enabled) {
      throw new ServiceUnavailableException('Chat support is currently disabled');
    }
    return dailyIpCap;
  }

  private async enforcePostgresRateLimits(sessionId: string, ip: string, dailyIpCap: number): Promise<void> {
    const windowCutoff = new Date(Date.now() - CHAT_WINDOW_MS);
    const dayCutoff = new Date(Date.now() - CHAT_DAY_MS);
    const [ipWindowCount, ipDayCount, sessionCount] = await Promise.all([
      this.repo.countUserMessagesByIpSince(ip, windowCutoff),
      this.repo.countUserMessagesByIpSince(ip, dayCutoff),
      this.repo.countUserMessagesBySessionSince(sessionId, windowCutoff),
    ]);
    if (ipWindowCount >= CHAT_MAX_PER_IP) {
      throw new HttpException('Too many chat messages (IP rate limit reached)', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (ipDayCount >= dailyIpCap) {
      throw new HttpException('Daily chat message cap reached for this IP', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (sessionCount >= CHAT_MAX_PER_SESSION) {
      throw new HttpException('Too many chat messages (session rate limit reached)', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  private async verifySessionAccess(sessionId: string, userId: string | null, guestToken?: string) {
    const session = await this.repo.findSessionById(sessionId);
    if (!session) throw new NotFoundException('Chat session not found');
    if (session.userId) {
      if (!userId || session.userId !== userId) {
        throw new ForbiddenException('You do not have access to this chat session');
      }
    } else if (session.guestToken) {
      if (!guestToken || this.hashGuestToken(guestToken) !== session.guestToken) {
        throw new ForbiddenException('Valid x-guest-token is required for this guest session');
      }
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
      content: sanitizePlainText(row.content),
      cards: Array.isArray(meta.cards) ? meta.cards : [],
      escalationOffered: Boolean(meta.escalationOffered),
      createdAt: row.createdAt.toISOString(),
    };
  }

  async createSession(userId: string | null): Promise<CreateChatSessionResponse> {
    await this.assertChatEnabled();
    const rawGuestToken = userId ? null : crypto.randomBytes(24).toString('hex');
    const guestTokenHash = rawGuestToken ? this.hashGuestToken(rawGuestToken) : null;
    const session = await this.repo.createSession({ userId, guestTokenHash });
    return {
      sessionId: session.id,
      guestToken: rawGuestToken,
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
    const dailyIpCap = await this.assertChatEnabled();
    await this.verifySessionAccess(sessionId, userId, guestToken);
    await this.enforcePostgresRateLimits(sessionId, ip, dailyIpCap);

    const prior = await this.repo.listMessages(sessionId, 20);
    let consecutiveMisses = 0;
    for (let i = prior.length - 1; i >= 0; i--) {
      if (prior[i].role !== 'ASSISTANT') continue;
      const meta = (prior[i].toolCallsJson ?? {}) as { unanswered?: boolean };
      if (meta.unanswered) consecutiveMisses++;
      else break;
    }

    const cleanInput = sanitizePlainText(dto.content);
    await this.repo.addMessage({ sessionId, role: 'USER', content: cleanInput, requestIp: ip });

    const result = await this.provider.reply(
      {
        sessionId,
        userId,
        history: prior
          .filter((m) => m.role === 'USER' || m.role === 'ASSISTANT')
          .map((m) => ({ role: m.role as 'USER' | 'ASSISTANT', content: sanitizePlainText(m.content) })),
        userMessage: cleanInput,
        consecutiveMisses,
      },
      this.tools,
    );

    const assistantRow = await this.repo.addMessage({
      sessionId,
      role: 'ASSISTANT',
      content: sanitizePlainText(result.text),
      meta: { cards: result.cards, unanswered: result.unanswered, escalationOffered: result.escalationOffered },
    });

    return { sessionId, reply: this.toMessageDto(assistantRow) };
  }

  async confirmCallback(
    sessionId: string,
    dto: ConfirmCallbackDto,
    userId: string | null,
    guestToken: string | undefined,
  ): Promise<SendChatMessageResponse> {
    await this.assertChatEnabled();
    await this.verifySessionAccess(sessionId, userId, guestToken);

    const row = await this.repo.createCallback({
      userId,
      name: dto.name,
      phone: dto.phone,
      preferredTime: dto.preferredTime ?? null,
      city: dto.city ?? null,
      topic: dto.topic ?? 'Chatbot escalation',
    });

    this.events.emit('callback.created', {
      callbackId: row.id,
      name: row.name,
      phone: row.phone,
      preferredTime: row.preferredTime,
      city: row.city,
      topic: row.topic,
    });

    const card: ChatCard = {
      type: 'callback',
      title: 'Callback Requested',
      subtitle: `${row.name} (${row.phone})`,
      meta: { id: row.id },
    };

    const assistantRow = await this.repo.addMessage({
      sessionId,
      role: 'ASSISTANT',
      content: `Callback request confirmed (${row.id}). Our team will reach out shortly.`,
      meta: { cards: [card], unanswered: false, escalationOffered: false },
    });

    return { sessionId, reply: this.toMessageDto(assistantRow) };
  }

  async getHistory(sessionId: string, userId: string | null, guestToken?: string): Promise<ChatHistoryResponse> {
    await this.verifySessionAccess(sessionId, userId, guestToken);
    const rows = await this.repo.listMessages(sessionId, 50);
    return { sessionId, messages: rows.map((r) => this.toMessageDto(r)) };
  }

  async listActiveFaqs(): Promise<FaqItem[]> {
    const rows = await this.repo.listActiveFaqs();
    return rows.map((f) => ({ ...f, question: sanitizePlainText(f.question), answer: sanitizePlainText(f.answer) }));
  }

  async listAllFaqs(): Promise<FaqItem[]> {
    const rows = await this.repo.listAllFaqs();
    return rows.map((f) => ({ ...f, question: sanitizePlainText(f.question), answer: sanitizePlainText(f.answer) }));
  }

  async createFaq(dto: CreateFaqDto, adminUserId?: string): Promise<FaqItem> {
    const row = await this.repo.createFaq(dto);
    if (adminUserId) {
      await this.audit.record({ actorId: adminUserId, action: 'ADMIN_FAQ_CREATED', entityType: 'FaqEntry', entityId: row.id });
    }
    return row;
  }

  async updateFaq(id: string, dto: UpdateFaqDto, adminUserId?: string): Promise<FaqItem> {
    const row = await this.repo.updateFaq(id, dto);
    if (adminUserId) {
      await this.audit.record({ actorId: adminUserId, action: 'ADMIN_FAQ_UPDATED', entityType: 'FaqEntry', entityId: id });
    }
    return row;
  }

  async deleteFaq(id: string, adminUserId?: string): Promise<{ deleted: true }> {
    await this.repo.deleteFaq(id);
    if (adminUserId) {
      await this.audit.record({ actorId: adminUserId, action: 'ADMIN_FAQ_SOFT_DELETED', entityType: 'FaqEntry', entityId: id });
    }
    return { deleted: true };
  }
}
