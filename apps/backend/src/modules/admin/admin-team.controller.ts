import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { UserRole } from '@letgethome/types';
import { setRefreshCookie } from '../auth/auth.controller.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AdminTeamService } from './admin-team.service.js';
import {
  AdminEmailChangeConfirmDto,
  AdminEmailChangeRequestDto,
  AdminTeamStatusDto,
  AdminUnlockEmailDto,
  CreateAdminTeamDto,
} from './dto/admin-team.dto.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminTeamController {
  constructor(private readonly team: AdminTeamService) {}

  @Get('team')
  listTeam() {
    return this.team.listTeam();
  }

  @Post('team')
  createAdmin(@CurrentUser() admin: AuthenticatedUser, @Body() dto: CreateAdminTeamDto) {
    return this.team.createAdmin(admin.userId, dto.name, dto.email);
  }

  @Patch('team/:id/status')
  setAdminStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminTeamStatusDto,
  ) {
    return this.team.setAdminStatus(admin.userId, id, dto.isActive, dto.reason);
  }

  @Post('team/email-change/request')
  @HttpCode(200)
  requestEmailChange(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminEmailChangeRequestDto,
    @Req() req: Request,
  ) {
    const requestIp = req.ip || req.socket.remoteAddress || 'unknown';
    return this.team.requestEmailChange(
      admin.userId,
      dto.newEmail,
      dto.currentPassword,
      requestIp,
      dto.clientRequestId,
    );
  }

  @Post('team/email-change/confirm')
  @HttpCode(200)
  async confirmEmailChange(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminEmailChangeConfirmDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { auth, refreshToken } = await this.team.confirmEmailChange(
      admin.userId,
      dto.newEmail,
      dto.code,
    );
    setRefreshCookie(res, refreshToken);
    return auth;
  }

  @Post('users/:id/unlock-login')
  @HttpCode(200)
  unlockUserLogin(@CurrentUser() admin: AuthenticatedUser, @Param('id') id: string) {
    return this.team.unlockUserLoginById(admin.userId, id);
  }

  @Post('users/unlock-login')
  @HttpCode(200)
  unlockEmailLogin(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminUnlockEmailDto) {
    return this.team.unlockUserLoginByEmail(admin.userId, dto.email);
  }
}
