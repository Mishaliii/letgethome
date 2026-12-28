import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Postgres-backed sliding-window rate limiter safe across serverless cold starts. */
@Injectable()
export class DbRateLimitService {
  constructor(private readonly prisma: PrismaService) {}

  async consume(
    bucket: string,
    scopeKey: string,
    limit: number,
    windowSeconds: number,
    errorMessage: string,
  ): Promise<void> {
    const normalizedKey = scopeKey.trim().toLowerCase() || 'unknown';
    const cutoff = new Date(Date.now() - windowSeconds * 1000);
    const count = await this.prisma.client.rateLimitHit.count({
      where: {
        bucket,
        scopeKey: normalizedKey,
        createdAt: { gte: cutoff },
      },
    });
    if (count >= limit) {
      throw new HttpException(errorMessage, HttpStatus.TOO_MANY_REQUESTS);
    }
    await this.prisma.client.rateLimitHit.create({
      data: { bucket, scopeKey: normalizedKey },
    });
  }
}
