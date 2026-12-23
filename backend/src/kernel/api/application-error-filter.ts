import type { ServerResponse } from 'node:http';
import { Catch, HttpException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ApplicationError, TooManyAttempts } from '../application/errors';
import { toHttpException } from './http-errors';

/**
 * Traduz as recusas dos casos de uso para HTTP, na borda (ADR-018). Falhas inesperadas não
 * chegam ao logger padrão do Nest com mensagens do banco ou dados da requisição.
 */
@Catch()
export class ApplicationErrorFilter extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost) {
    if (!(error instanceof ApplicationError)) {
      const safeError =
        error instanceof HttpException ? error : new HttpException('Internal server error', 500);
      super.catch(safeError, host);
      return;
    }
    const exception = toHttpException(error);
    if (!(error instanceof TooManyAttempts)) {
      super.catch(exception, host);
      return;
    }
    // Escrita direta: a resposta 429 não leva ETag nem outro cabeçalho do Express.
    const response = host.switchToHttp().getResponse<ServerResponse>();
    response.statusCode = exception.getStatus();
    response.setHeader('Retry-After', String(error.retryAfterSeconds));
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(exception.getResponse()));
  }
}
