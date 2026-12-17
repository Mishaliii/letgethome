import { Controller, Get, UseGuards } from '@nestjs/common';
import type { OwnerStatus, UserProfileResponse, UserRole } from '@letgethome/types';
import { AuthRepository } from '../auth/auth.repository.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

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
      role: user.role as UserRole,
      ...(user.ownerProfile ? { ownerStatus: user.ownerProfile.status as OwnerStatus } : {}),
    };
  }
}
