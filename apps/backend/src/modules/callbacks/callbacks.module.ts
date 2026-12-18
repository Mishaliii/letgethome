import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminCallbacksController, CallbacksController } from './callbacks.controller.js';
import { CallbacksRepository } from './callbacks.repository.js';
import { CallbacksService } from './callbacks.service.js';

export { CreateCallbackDto, ListCallbacksQueryDto, UpdateCallbackDto } from './callbacks.service.js';

@Module({
  imports: [AuthModule],
  controllers: [CallbacksController, AdminCallbacksController],
  providers: [CallbacksRepository, CallbacksService],
})
export class CallbacksModule {}
