import type { ServerResponse } from 'node:http';
import { Catch } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ApplicationError, TooManyAttempts } from '../application/errors';
import { toHttpException } from './http-errors';

/**
 * Traduz as recusas dos casos de uso para HTTP, na borda (ADR-018). Qualquer outra exceção
 * segue para o tratamento padrão do Nest.
 */
@Catch(ApplicationError)
export class ApplicationErrorFilter extends BaseExceptionFilter {
  override catch(error: ApplicationError, host: ArgumentsHost) {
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
