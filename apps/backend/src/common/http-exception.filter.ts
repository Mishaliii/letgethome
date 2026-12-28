import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/** Global filter scrubbing unexpected 5xx details and stack traces in production. */
@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (status >= 500 && process.env.NODE_ENV === 'production') {
        response.status(status).json({
          statusCode: status,
          message: 'Internal server error',
          path: request.url,
        });
        return;
      }
      if (typeof body === 'string') {
        response.status(status).json({ statusCode: status, message: body, path: request.url });
        return;
      }
      response.status(status).json({
        ...(body as Record<string, unknown>),
        statusCode: status,
        path: request.url,
      });
      return;
    }

    const message =
      process.env.NODE_ENV !== 'production' && exception instanceof Error
        ? exception.message
        : 'Internal server error';

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message,
      path: request.url,
    });
  }
}
