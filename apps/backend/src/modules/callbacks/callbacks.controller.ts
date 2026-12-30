import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import type { Request } from 'express';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  CallbacksService,
  CreateCallbackDto,
  ListCallbacksQueryDto,
  UpdateCallbackDto,
} from './callbacks.service.js';

@Controller('callbacks')
export class CallbacksController {
  constructor(private readonly service: CallbacksService) {}

  @Post()
  create(@Body() dto: CreateCallbackDto, @Req() req: Request) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    return this.service.create(dto, ip);
  }
}

@Controller('admin/callbacks')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminCallbacksController {
  constructor(private readonly service: CallbacksService) {}

  @Get()
  list(@Query() query: ListCallbacksQueryDto) {
    return this.service.list(query);
  }

  @Patch(':id')
  update(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateCallbackDto,
  ) {
    return this.service.update(id, dto, admin.userId);
  }
}
