import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { validateSongSubmission, validateVersionProposal } from './validate-submission';

const valid = { title: 'T', artists: ['A'], chordPro: '[G]a', authorized: true };

describe('validateSongSubmission', () => {
  it('accepts a complete submission', () => {
    expect(validateSongSubmission(valid, ptBR)).toEqual({});
  });

  it('explains every missing field', () => {
    expect(
      validateSongSubmission({ title: '', artists: [' '], chordPro: ' ', authorized: false }, ptBR),
    ).toEqual({
      title: 'Informe o título.',
      artists: 'Informe o artista ou autor.',
      chordPro: 'Escreva a cifra.',
      authorized: 'Confirme a autorização para enviar.',
    });
  });

  it('accepts blank extra artist fields, which are left out when sending', () => {
    expect(validateSongSubmission({ ...valid, artists: ['A', ' ', ''] }, ptBR)).toEqual({});
  });

  it('refuses a credit that does not fit in the song', () => {
    const artists = ['A'.repeat(100), 'B'.repeat(100), 'C'];

    expect(validateSongSubmission({ ...valid, artists }, ptBR).artists).toBe(
      'Os nomes dos artistas juntos passam de 200 letras.',
    );
  });

  it('blocks sheets with errors but not with warnings only', () => {
    expect(validateSongSubmission({ ...valid, chordPro: '[C aberto' }, ptBR).chordPro).toBe(
      'Corrija os erros da cifra antes de enviar.',
    );
    expect(validateSongSubmission({ ...valid, chordPro: '[xyz]a' }, ptBR)).toEqual({});
  });
});

describe('validateVersionProposal', () => {
  it('accepts a sheet with the rights declaration, without asking for title or artist', () => {
    expect(validateVersionProposal({ chordPro: '[G]a', authorized: true }, ptBR)).toEqual({});
  });

  it('explains what is missing', () => {
    expect(validateVersionProposal({ chordPro: ' ', authorized: false }, ptBR)).toEqual({
      chordPro: 'Escreva a cifra.',
      authorized: 'Confirme a autorização para enviar.',
    });
  });

  it('points at a link that is not of its service, and accepts empty ones', () => {
    const draft = { chordPro: '[G]a', authorized: true };

    expect(validateVersionProposal({ ...draft, youtube: '', spotify: ' ' }, ptBR)).toEqual({});
    expect(
      validateVersionProposal({ ...draft, youtube: 'https://example.com/x' }, ptBR),
    ).toHaveProperty('youtube');
  });

  it('blocks sheets with errors', () => {
    expect(
      validateVersionProposal({ chordPro: '[C aberto', authorized: true }, ptBR).chordPro,
    ).toBe('Corrija os erros da cifra antes de enviar.');
  });
});
