import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OwnerPropertiesController } from './owner-properties.controller.js';
import { PropertiesRepository } from './properties.repository.js';
import { PropertiesService } from './properties.service.js';
import { PropertiesV2Repository } from './properties-v2.repository.js';
import { PropertyNotesService } from './property-notes.service.js';
import { PublicPropertiesController } from './public-properties.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [OwnerPropertiesController, PublicPropertiesController],
  providers: [PropertiesRepository, PropertiesV2Repository, PropertiesService, PropertyNotesService],
  exports: [PropertiesService, PropertiesRepository],
})
export class PropertiesModule {}
