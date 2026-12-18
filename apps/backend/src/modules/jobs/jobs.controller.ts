import { Controller, Headers, HttpCode, Inject, Post, UnauthorizedException } from '@nestjs/common';
import crypto from 'node:crypto';
import { JOB_QUEUE, type JobQueue, type JobRunResult } from './job-queue.interface.js';

@Controller('jobs')
export class JobsController {
  constructor(@Inject(JOB_QUEUE) private readonly jobQueue: JobQueue) {}

  @Post('run')
  @HttpCode(200)
  async runDueJobs(
    @Headers('x-cron-secret') cronSecret?: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<JobRunResult> {
    const expected = process.env.CRON_SECRET;
    if (!expected) {
      throw new UnauthorizedException('CRON_SECRET is not configured');
    }

    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const provided = cronSecret ?? bearer ?? '';
    const a = Buffer.from(provided, 'utf8');
    const b = Buffer.from(expected, 'utf8');

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid cron secret');
    }

    const result = await this.jobQueue.runDueJobs();
    return { ok: true, ...result };
  }
}
