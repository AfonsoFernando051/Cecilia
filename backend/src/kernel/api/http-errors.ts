import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  PreconditionFailedException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ApplicationError } from '../application/errors';

/** O corpo é o mesmo das exceções do Nest, que os clientes já interpretam pelo `message`. */
export function toHttpException({ kind, code }: ApplicationError): HttpException {
  switch (kind) {
    case 'invalid':
      return new BadRequestException(code);
    case 'unauthenticated':
      return new UnauthorizedException(code);
    case 'forbidden':
      return new ForbiddenException(code);
    case 'not-found':
      return new NotFoundException(code);
    case 'conflict':
      return new ConflictException(code);
    case 'precondition-failed':
      return new PreconditionFailedException(code);
    case 'precondition-required':
      return new HttpException(code ?? kind, HttpStatus.PRECONDITION_REQUIRED);
    case 'too-many-attempts':
      return new HttpException(
        { statusCode: HttpStatus.TOO_MANY_REQUESTS, message: code ?? kind },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    case 'unavailable':
      return new ServiceUnavailableException(code);
  }
}
