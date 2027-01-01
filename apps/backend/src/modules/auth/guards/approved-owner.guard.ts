import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthRepository } from '../auth.repository.js';
import type { AuthenticatedUser } from '../decorators/current-user.decorator.js';

@Injectable()
export class ApprovedOwnerGuard implements CanActivate {
  constructor(private readonly authRepo: AuthRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (!request.user || request.user.role !== 'OWNER') {
      throw new ForbiddenException('Owner access required');
    }

    const profile = await this.authRepo.findUserProfileById(request.user.userId);
    if (!profile?.ownerProfile) {
      throw new ForbiddenException('Owner access required');
    }
    if (profile.ownerProfile.status === 'SUSPENDED') {
      throw new ForbiddenException('Owner account is suspended. Contact support.');
    }
    if (profile.ownerProfile.status === 'REJECTED') {
      throw new ForbiddenException('Owner application was rejected. Re-submit KYC documents to reopen review.');
    }
    if (profile.ownerProfile.status !== 'APPROVED') {
      throw new ForbiddenException('Owner account is pending approval');
    }
    return true;
  }
}
