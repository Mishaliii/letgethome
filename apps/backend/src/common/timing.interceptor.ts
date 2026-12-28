import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, finalize } from 'rxjs';
import { enterDbTiming } from '../prisma/prisma-timing.context.js';

@Injectable()
export class TimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(TimingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const startMs = performance.now();
    const dbStore = enterDbTiming();

    return next.handle().pipe(
      finalize(() => {
        const totalMs = Math.max(0.1, performance.now() - startMs);
        const dbMs = dbStore.dbMs;
        const appMs = Math.max(0, totalMs - dbMs);

        if (!res.headersSent) {
          res.setHeader(
            'Server-Timing',
            `app;dur=${appMs.toFixed(1)}, db;dur=${dbMs.toFixed(1)};desc="${dbStore.queryCount} queries"`,
          );
        }

        if (process.env.NODE_ENV !== 'test' || process.env.LOG_TIMING === 'true') {
          this.logger.log(
            `[timing] ${req.method} ${req.originalUrl || req.url} ${res.statusCode} total=${totalMs.toFixed(1)}ms db=${dbMs.toFixed(1)}ms queries=${dbStore.queryCount}`,
          );
        }
      }),
    );
  }
}
