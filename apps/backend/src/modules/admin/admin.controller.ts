import { Body, Controller, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AdminService } from './admin.service.js';
import {
  ConfirmGooglePlaceDto,
  ConfirmStarClassDto,
  OptionalReasonDto,
  RejectReasonDto,
  RequestDocumentsDto,
  VerifyDocumentDto,
  VerifyPropertyDto,
} from './dto/admin.dto.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Patch('owners/:id/approve')
  approveOwner(@CurrentUser() admin: AuthenticatedUser, @Param('id') id: string) {
    return this.service.approveOwner(admin.userId, id);
  }

  @Patch('owners/:id/reject')
  rejectOwner(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.service.rejectOwner(admin.userId, id, dto.reason);
  }

  @Post('owners/:id/request-documents')
  requestOwnerDocuments(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RequestDocumentsDto,
  ) {
    return this.service.requestOwnerDocuments(admin.userId, id, dto);
  }

  @Post('owners/:id/reopen')
  reopenOwnerReview(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.service.reopenOwnerReview(admin.userId, id, dto.reason);
  }

  @Post('owners/:id/suspend')
  suspendOwner(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.service.suspendOwner(admin.userId, id, dto.reason);
  }

  @Post('owners/:id/reinstate')
  reinstateOwner(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: OptionalReasonDto,
  ) {
    return this.service.reinstateOwner(admin.userId, id, dto.reason);
  }

  @Patch('properties/:id/approve')
  approveProperty(@CurrentUser() admin: AuthenticatedUser, @Param('id') id: string) {
    return this.service.approveProperty(admin.userId, id);
  }

  @Patch('properties/:id/reject')
  rejectProperty(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.service.rejectProperty(admin.userId, id, dto.reason);
  }

  @Post('properties/:id/request-changes')
  requestPropertyChanges(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.service.requestPropertyChanges(admin.userId, id, dto.reason);
  }

  @Patch('documents/:id/verify')
  verifyDocument(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: VerifyDocumentDto,
  ) {
    return this.service.verifyDocument(admin.userId, id, dto.status);
  }

  @Patch('properties/:id/verify')
  verifyProperty(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: VerifyPropertyDto,
  ) {
    return this.service.verifyProperty(admin.userId, id, dto.verified);
  }

  @Patch('properties/:id/star-class')
  confirmStarClass(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ConfirmStarClassDto,
  ) {
    return this.service.setStarClass(admin.userId, id, dto.starClass, dto.confirmed);
  }

  @Patch('properties/:id/google-place')
  confirmGooglePlace(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ConfirmGooglePlaceDto,
  ) {
    return this.service.setGooglePlace(admin.userId, id, dto.googlePlaceId, dto.confirmed);
  }
}
