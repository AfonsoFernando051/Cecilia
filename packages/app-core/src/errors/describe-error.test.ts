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

  it('tells why a rehearsal cannot become the event it prepares (BR77)', () => {
    expect(describeError(new ApiError('conflict', 'rehearsal-started'), ptBR)).toMatchObject({
      title: 'Este ensaio não pode ser transformado',
      message: 'Ele já começou ou já passou, e o histórico não muda.',
    });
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

  it('tells why a repertoire could not be shared or copied (BR40)', () => {
    expect(describeError(new ApiError('conflict', 'not-published'), ptBR)).toMatchObject({
      title: 'Compartilhar o repertório',
      message: 'Publique o repertório para poder compartilhá-lo.',
    });
    expect(describeError(new ApiError('conflict', 'event-cancelled'), ptBR).message).toBe(
      'Um evento cancelado não pode ser compartilhado.',
    );
    expect(describeError(new ApiError('not_found', 'share-not-found'), ptBR).title).toBe(
      'Este link não abre mais',
    );
    expect(describeError(new ApiError('validation', 'shared-type-mismatch'), ptBR).message).toBe(
      'Este repertório é de outro tipo de evento e não pode ser copiado para este.',
    );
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

  it.each([
    [
      'validation',
      'recurrence-without-occurrences',
      'Esta repetição não tem nenhuma data por vir.',
    ],
    ['validation', 'recurrence-change-in-past', 'Só dá para mudar a repetição de hoje em diante.'],
    [
      'conflict',
      'too-many-recurrences',
      'O ministério já tem 30 repetições ativas. Encerre uma para criar outra.',
    ],
    ['conflict', 'stale-recurrence', 'Outra pessoa mudou esta repetição. Recarregue a tela.'],
  ] as const)('tells why a repetition was refused (%s, %s)', (kind, code, message) => {
    expect(describeError(new ApiError(kind, code), ptBR)).toMatchObject({
      title: 'Confira a repetição',
      message,
    });
  });

  it.each([
    [
      'validation',
      'template-limit',
      'Você chegou ao limite de 50 templates. Exclua um para criar outro.',
    ],
    [
      'conflict',
      'stale-template',
      'O template mudou em outro aparelho. Volte à lista e abra-o de novo.',
    ],
  ] as const)('tells why a template was refused (%s, %s)', (kind, code, message) => {
    expect(describeError(new ApiError(kind, code), ptBR)).toMatchObject({
      title: 'Templates de momentos',
      message,
    });
  });

  it('asks to wait when there were too many attempts', () => {
    expect(describeError(new ApiError('rate_limited'), ptBR)).toMatchObject({
      title: 'Muitas tentativas',
      message: 'Aguarde alguns minutos antes de tentar de novo.',
    });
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

it('shows the server reference without exposing the internal message', () => {
  const id = '189b184e-12c1-4cad-ae02-61bfb1ab14a1';
  const description = describeError(new ApiError('server', 'private', id), ptBR);
  expect(description.message).toContain('Código de suporte: ' + id);
  expect(description.message).not.toContain('private');
});
