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
import { describe, expect, it } from 'vitest';
import { ApplicationError, TooManyAttempts } from '../application/errors';
import { toHttpException } from './http-errors';

const answerOf = (exception: HttpException) => ({
  status: exception.getStatus(),
  body: exception.getResponse(),
});

/** Cada recusa responde exatamente como a exceção do Nest que os módulos lançavam antes. */
describe('toHttpException', () => {
  it.each([
    ['invalid', 'missing-reason', new BadRequestException('missing-reason')],
    ['unauthenticated', 'session_ended', new UnauthorizedException('session_ended')],
    ['forbidden', undefined, new ForbiddenException()],
    ['not-found', undefined, new NotFoundException()],
    ['not-found', 'not-published', new NotFoundException('not-published')],
    ['conflict', 'event-cancelled', new ConflictException('event-cancelled')],
    ['precondition-failed', 'stale-event', new PreconditionFailedException('stale-event')],
    [
      'precondition-required',
      'precondition-required',
      new HttpException('precondition-required', HttpStatus.PRECONDITION_REQUIRED),
    ],
    [
      'unavailable',
      'google_sign_in_unavailable',
      new ServiceUnavailableException('google_sign_in_unavailable'),
    ],
  ] as const)('answers %s (%s) like before', (kind, code, expected) => {
    expect(answerOf(toHttpException(new ApplicationError(kind, code)))).toEqual(answerOf(expected));
  });

  it('answers too many attempts with status 429 and the stable code', () => {
    expect(answerOf(toHttpException(new TooManyAttempts(30)))).toEqual({
      status: 429,
      body: { statusCode: 429, message: 'too_many_attempts' },
    });
  });
});
