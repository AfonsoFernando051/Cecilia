import { ptBR } from '@missa/i18n';
import { ApiError } from '@missa/api-client';
import { describe, expect, it } from 'vitest';
import { describeError } from './describe-error';

describe('describeError', () => {
  it('describes network failures as offline', () => {
    expect(describeError(new ApiError('network'), ptBR)).toEqual({
      kind: 'offline',
      title: 'Sem conexão',
      message: 'Verifique a internet e tente de novo. Repertórios baixados continuam disponíveis.',
    });
  });

  it('describes missing permissions', () => {
    expect(describeError(new ApiError('forbidden'), ptBR).kind).toBe('forbidden');
  });

  it('describes conflicts and validation', () => {
    expect(describeError(new ApiError('conflict'), ptBR).title).toBe('Os dados mudaram');
    expect(describeError(new ApiError('validation'), ptBR).title).toBe('Confira os dados');
  });

  it.each([
    ['invalid-playlist-name', 'O nome da playlist precisa ter de 1 a 80 caracteres.'],
    ['playlist-limit', 'Você chegou ao limite de 50 playlists. Exclua uma para criar outra.'],
    ['too-many-songs', 'Uma playlist tem no máximo 200 músicas.'],
    ['song-unavailable', 'Esta música não está mais disponível na Biblioteca.'],
  ])('tells why a playlist was refused (%s)', (code, message) => {
    expect(describeError(new ApiError('validation', code), ptBR)).toMatchObject({
      title: 'Playlists',
      message,
    });
  });

  it.each([
    ['duplicate-event-date', 'O evento já tem uma data neste dia e horário.'],
    ['too-many-event-dates', 'Um evento tem no máximo 50 datas.'],
  ])('tells why a date of an event was refused (%s)', (code, message) => {
    expect(describeError(new ApiError('validation', code), ptBR)).toMatchObject({
      title: 'Confira as datas',
      message,
    });
  });

  it('asks to wait when there were too many attempts', () => {
    expect(describeError(new ApiError('rate_limited'), ptBR)).toMatchObject({
      title: 'Muitas tentativas',
      message: 'Aguarde alguns minutos antes de tentar de novo.',
    });
  });

  it('says when a feature is not connected to the real API yet', () => {
    expect(describeError(new ApiError('unavailable'), ptBR).message).toBe(
      'Este recurso ainda não está ligado à API.',
    );
  });

  it('falls back to a generic message for unknown errors', () => {
    expect(describeError(new Error('boom'), ptBR)).toMatchObject({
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
    expect(describeError(new ApiError(kind), ptBR).title).toBe(title);
  });

  it('says that a link was refused', () => {
    const refused = describeError(new ApiError('validation', 'invalid-spotify-link'), ptBR);

    expect(refused.title).toBe('Link não aceito');
    expect(refused.message).toBe('Use um link https de faixa do Spotify.');
  });
});
