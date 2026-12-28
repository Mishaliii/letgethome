import { BadRequestException, Body, ConflictException, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { OwnerStatus, UserProfileResponse, UserRole } from '@letgethome/types';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { AuthRepository } from '../auth/auth.repository.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}

@Controller('users')
export class UsersController {
  constructor(private readonly authRepo: AuthRepository) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@CurrentUser() current: AuthenticatedUser): Promise<UserProfileResponse> {
    const user = await this.authRepo.findUserProfileById(current.userId);
    if (!user) {
      return {
        id: current.userId,
        email: current.email,
        name: current.email.split('@')[0],
        role: current.role,
      };
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      referralCode: user.referralCode,
      role: user.role as UserRole,
      ...(user.ownerProfile ? { ownerStatus: user.ownerProfile.status as OwnerStatus } : {}),
      hasPassword: Boolean(user.passwordHash),
      needsPasswordSetup: !user.passwordHash,
      emailVerified: Boolean(user.emailVerifiedAt),
    };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateMe(
    @CurrentUser() current: AuthenticatedUser,
    @Body() dto: UpdateMyProfileDto,
  ): Promise<UserProfileResponse> {
    const name = dto.name === undefined ? undefined : sanitizePlainText(dto.name).slice(0, 80);
    const phone = dto.phone === undefined ? undefined : sanitizePlainText(dto.phone).slice(0, 20) || null;
    if (name === undefined && phone === undefined) {
      throw new BadRequestException('Provide name or phone to update');
    }
    try {
      const updated = await this.authRepo.updateUserProfile(current.userId, {
        ...(name !== undefined ? { name } : {}),
        ...(phone !== undefined ? { phone } : {}),
      });
      return {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        phone: updated.phone,
        referralCode: updated.referralCode,
        role: updated.role as UserRole,
        ...(updated.ownerProfile ? { ownerStatus: updated.ownerProfile.status as OwnerStatus } : {}),
        hasPassword: Boolean(updated.passwordHash),
        needsPasswordSetup: !updated.passwordHash,
        emailVerified: Boolean(updated.emailVerifiedAt),
      };
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw new ConflictException('Phone number is already linked to another account');
      }
      throw err;
    }
  }
}
