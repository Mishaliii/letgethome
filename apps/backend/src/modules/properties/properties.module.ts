import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OwnerPropertiesController } from './owner-properties.controller.js';
import { PropertiesRepository } from './properties.repository.js';
import { PropertiesService } from './properties.service.js';
import { PublicPropertiesController } from './public-properties.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [OwnerPropertiesController, PublicPropertiesController],
  providers: [PropertiesRepository, PropertiesService],
  exports: [PropertiesService, PropertiesRepository],
})
export class PropertiesModule {}
