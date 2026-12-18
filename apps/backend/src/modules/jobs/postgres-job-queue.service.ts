import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { JobHandler, JobQueue } from './job-queue.interface.js';

@Injectable()
export class PostgresJobQueueService implements JobQueue {
  private readonly logger = new Logger(PostgresJobQueueService.name);
  private readonly handlers = new Map<string, JobHandler>();

  constructor(private readonly prisma: PrismaService) {
    this.handlers.set('PING', async () => {});
  }

  registerHandler(type: string, handler: JobHandler): void {
    this.handlers.set(type, handler);
  }

  async enqueue(type: string, payload: Record<string, unknown>, runAt = new Date()): Promise<string> {
    const job = await this.prisma.client.job.create({
      data: {
        type,
        payload: payload as Prisma.InputJsonValue,
        status: 'PENDING',
        runAt,
      },
    });
    return job.id;
  }

  async runDueJobs(limit = 50): Promise<{ processed: number; failed: number }> {
    const now = new Date();
    const dueJobs = await this.prisma.client.job.findMany({
      where: { status: 'PENDING', runAt: { lte: now } },
      orderBy: { runAt: 'asc' },
      take: limit,
    });

    let processed = 0;
    let failed = 0;

    for (const job of dueJobs) {
      const claimed = await this.prisma.client.job.updateMany({
        where: { id: job.id, status: 'PENDING' },
        data: { status: 'PROCESSING', attempts: { increment: 1 } },
      });
      if (claimed.count === 0) continue;

      const handler = this.handlers.get(job.type);
      if (!handler) {
        await this.prisma.client.job.update({
          where: { id: job.id },
          data: { status: 'FAILED', lastError: `No handler registered for job type: ${job.type}` },
        });
        failed++;
        continue;
      }

      try {
        await handler((job.payload ?? {}) as Record<string, unknown>);
        await this.prisma.client.job.update({
          where: { id: job.id },
          data: { status: 'DONE', lastError: null },
        });
        processed++;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const currentAttempts = job.attempts + 1;
        const maxAttempts = 3;
        if (currentAttempts < maxAttempts) {
          const delayMs = Math.pow(2, currentAttempts) * 15_000;
          const nextRunAt = new Date(Date.now() + delayMs);
          this.logger.warn(
            `Job ${job.id} (${job.type}) failed (attempt ${currentAttempts}/${maxAttempts}); retrying at ${nextRunAt.toISOString()}: ${message}`,
          );
          await this.prisma.client.job.update({
            where: { id: job.id },
            data: { status: 'PENDING', runAt: nextRunAt, lastError: message },
          });
        } else {
          this.logger.error(`Job ${job.id} (${job.type}) permanently failed after ${currentAttempts} attempts: ${message}`);
          await this.prisma.client.job.update({
            where: { id: job.id },
            data: { status: 'FAILED', lastError: message },
          });
        }
        failed++;
      }
    }

    return { processed, failed };
  }
}
