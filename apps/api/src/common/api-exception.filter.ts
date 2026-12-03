import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ApiErrorBody } from '@dynamic-form/shared';
import type { Response } from 'express';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Turns every error into { statusCode, message, errors }. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ApiErrorBody {
    if (!(exception instanceof HttpException)) {
      this.logger.error(exception);
      return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error', errors: {} };
    }
    const statusCode = exception.getStatus();
    const payload = exception.getResponse();
    if (!isRecord(payload)) return { statusCode, message: String(payload), errors: {} };
    const message = Array.isArray(payload.message) ? payload.message.join(', ') : String(payload.message ?? exception.message);
    const errors = isRecord(payload.errors) ? (payload.errors as Record<string, string[]>) : {};
    return { statusCode, message, errors };
  }
}
