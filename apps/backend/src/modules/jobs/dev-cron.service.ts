import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { JOB_QUEUE, type JobQueue } from './job-queue.interface.js';

@Injectable()
export class DevCronService {
  private readonly logger = new Logger(DevCronService.name);

  constructor(@Inject(JOB_QUEUE) private readonly jobQueue: JobQueue) {}

  // Local development only: never runs in production or Vercel serverless
  @Cron(CronExpression.EVERY_MINUTE)
  async handleLocalDevCron(): Promise<void> {
    if (process.env.NODE_ENV !== 'development' || process.env.VERCEL === '1') {
      return;
    }
    const { processed, failed } = await this.jobQueue.runDueJobs();
    if (processed > 0 || failed > 0) {
      this.logger.log(`[DEV CRON] Ran due jobs: processed=${processed}, failed=${failed}`);
    }
  }
}
