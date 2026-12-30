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
import { AdminRepository } from './admin.repository.js';
import { AdminService } from './admin.service.js';

@Module({
  imports: [AuthModule],
  controllers: [AdminController, AdminOpsController, AdminCatalogController, AdminControlController],
  providers: [
    AdminRepository,
    AdminService,
    AdminOpsRepository,
    AdminCatalogRepository,
    AdminControlRepository,
    AdminControlService,
    AdminPayoutsService,
    AdminOpsService,
    AdminCatalogService,
  ],
})
export class AdminModule {}
