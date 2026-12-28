import {
  CallHandler,
  ExecutionContext,
  Injectable,
  UseInterceptors,
  applyDecorators,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

const PUBLIC_CACHE_HEADER = 'public, s-maxage=60, stale-while-revalidate=300';

@Injectable()
export class PublicCacheInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    return next.handle().pipe(
      tap(() => {
        if (res.headersSent) return;
        if (req.method !== 'GET') return;
        // Never allow shared caching if credentials were supplied or cookies are set
        if (req.headers.authorization || res.getHeader('Set-Cookie')) {
          res.setHeader('Cache-Control', 'private, no-store');
          return;
        }
        res.setHeader('Cache-Control', PUBLIC_CACHE_HEADER);
      }),
    );
  }
}

export function PublicCache() {
  return applyDecorators(UseInterceptors(PublicCacheInterceptor));
}
