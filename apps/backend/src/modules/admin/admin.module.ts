import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminCatalogController } from './admin-catalog.controller.js';
import { AdminCatalogRepository } from './admin-catalog.repository.js';
import { AdminCatalogService } from './admin-catalog.service.js';
import { AdminControlController } from './admin-control.controller.js';
import { AdminControlRepository } from './admin-control.repository.js';
import { AdminControlService } from './admin-control.service.js';
import { AdminController } from './admin.controller.js';
import { AdminOpsController } from './admin-ops.controller.js';
import { AdminOpsRepository } from './admin-ops.repository.js';
import { AdminOpsService } from './admin-ops.service.js';
import { AdminPayoutsService } from './admin-payouts.service.js';
import { AdminTeamController } from './admin-team.controller.js';
import { AdminTeamRepository } from './admin-team.repository.js';
import { AdminTeamService } from './admin-team.service.js';
import { AdminRepository } from './admin.repository.js';
import { AdminService } from './admin.service.js';

@Module({
  imports: [AuthModule],
  controllers: [
    AdminController,
    AdminOpsController,
    AdminCatalogController,
    AdminControlController,
    AdminTeamController,
  ],
  providers: [
    AdminRepository,
    AdminService,
    AdminOpsRepository,
    AdminCatalogRepository,
    AdminControlRepository,
    AdminTeamRepository,
    AdminControlService,
    AdminPayoutsService,
    AdminOpsService,
    AdminCatalogService,
    AdminTeamService,
  ],
})
export class AdminModule {}
