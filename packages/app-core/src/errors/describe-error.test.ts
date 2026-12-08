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

  it('explains that the authorization of a song does not allow another key', () => {
    expect(describeError(new ApiError('validation', 'transposition-not-allowed'))).toEqual({
      kind: 'error',
      title: 'Tom não permitido',
      message: 'A autorização desta música não permite mudar o tom.',
    });
  });

  it('explains a reference link from another service', () => {
    expect(describeError(new ApiError('validation', 'invalid-reference'))).toEqual({
      kind: 'error',
      title: 'Link não aceito',
      message: 'Use um link https de vídeo do YouTube ou de faixa do Spotify.',
    });
  });

  it('asks to wait when there were too many attempts', () => {
    expect(describeError(new ApiError('rate_limited'))).toMatchObject({
      title: 'Muitas tentativas',
      message: 'Aguarde alguns minutos antes de tentar de novo.',
    });
  });

  it('says when a feature is not connected to the real API yet', () => {
    expect(describeError(new ApiError('unavailable')).message).toBe(
      'Este recurso ainda não está ligado à API.',
    );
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
