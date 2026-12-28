import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { OwnerOverviewService } from './owner-overview.service.js';
import { OwnersController } from './owners.controller.js';
import { OwnersService } from './owners.service.js';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [OwnersController],
  providers: [OwnersService, OwnerOverviewService],
})
export class OwnersModule {}
