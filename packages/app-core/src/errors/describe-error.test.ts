import { ApiError } from '@missa/api-client';
import { describe, expect, it } from 'vitest';
import { describeError } from './describe-error';

describe('describeError', () => {
  it('describes network failures as offline', () => {
    expect(describeError(new ApiError('network'))).toEqual({
      kind: 'offline',
      title: 'Sem conexão',
      message: 'Verifique a internet e tente de novo. Repertórios baixados continuam disponíveis.',
    });
  });

  it('describes missing permissions', () => {
    expect(describeError(new ApiError('forbidden')).kind).toBe('forbidden');
  });

  it('describes conflicts and validation', () => {
    expect(describeError(new ApiError('conflict')).title).toBe('Os dados mudaram');
    expect(describeError(new ApiError('validation')).title).toBe('Confira os dados');
  });

  it('falls back to a generic message for unknown errors', () => {
    expect(describeError(new Error('boom'))).toMatchObject({
      kind: 'error',
      title: 'Algo deu errado',
    });
  });
});

describe('describeError for session, missing and server errors', () => {
  it.each([
    ['unauthorized', 'Sessão encerrada'],
    ['not_found', 'Não encontrado'],
    ['server', 'Algo deu errado'],
  ] as const)('names %s', (kind, title) => {
    expect(describeError(new ApiError(kind)).title).toBe(title);
  });
});
