import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsListener } from './notifications.listener.js';
import { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [AuthModule],
  providers: [NotificationsRepository, NotificationsService, NotificationsListener],
  exports: [NotificationsService],
})
export class NotificationsModule {}
