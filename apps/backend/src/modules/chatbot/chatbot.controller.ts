import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@letgethome/types';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  ChatbotService,
  ConfirmCallbackDto,
  CreateFaqDto,
  SendChatMessageDto,
  UpdateFaqDto,
} from './chatbot.service.js';

function extractOptionalUserId(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ') || !process.env.JWT_SECRET) return null;
  try {
    const decoded = jwt.verify(auth.slice(7).trim(), process.env.JWT_SECRET) as { sub?: string };
    return decoded.sub ?? null;
  } catch {
    return null;
  }
}

@Controller('chat')
export class ChatbotController {
  constructor(private readonly service: ChatbotService) {}

  @Post('sessions')
  createSession(@Req() req: Request) {
    return this.service.createSession(extractOptionalUserId(req));
  }

  @Post('sessions/:id/messages')
  sendMessage(
    @Param('id') id: string,
    @Body() dto: SendChatMessageDto,
    @Req() req: Request,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    return this.service.sendMessage(id, dto, extractOptionalUserId(req), guestToken, ip);
  }

  @Post('sessions/:id/confirm-callback')
  confirmCallback(
    @Param('id') id: string,
    @Body() dto: ConfirmCallbackDto,
    @Req() req: Request,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    return this.service.confirmCallback(id, dto, extractOptionalUserId(req), guestToken);
  }

  @Get('sessions/:id/messages')
  getHistory(
    @Param('id') id: string,
    @Req() req: Request,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    return this.service.getHistory(id, extractOptionalUserId(req), guestToken);
  }
}

@Controller('faqs')
export class PublicFaqController {
  constructor(private readonly service: ChatbotService) {}

  @Get()
  list() {
    return this.service.listActiveFaqs();
  }
}

@Controller('admin/faqs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminFaqController {
  constructor(private readonly service: ChatbotService) {}

  @Get()
  listAll() {
    return this.service.listAllFaqs();
  }

  @Post()
  create(@Body() dto: CreateFaqDto) {
    return this.service.createFaq(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateFaqDto) {
    return this.service.updateFaq(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.deleteFaq(id);
  }
}
