import { Global, Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { DevCronService } from './dev-cron.service.js';
import { JOB_QUEUE } from './job-queue.interface.js';
import { JobsController } from './jobs.controller.js';
import { PostgresJobQueueService } from './postgres-job-queue.service.js';

const isLocalDev = process.env.NODE_ENV === 'development' && process.env.VERCEL !== '1';

@Global()
@Module({
  imports: [...(isLocalDev ? [ScheduleModule.forRoot()] : [])],
  controllers: [JobsController],
  providers: [
    PostgresJobQueueService,
    {
      provide: JOB_QUEUE,
      useExisting: PostgresJobQueueService,
    },
    ...(isLocalDev ? [DevCronService] : []),
  ],
  exports: [JOB_QUEUE],
})
export class JobsModule {}
