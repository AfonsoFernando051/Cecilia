import { describe, expect, it } from 'vitest';
import { validateSongSubmission, validateVersionProposal } from './validate-submission';

const valid = { title: 'T', artist: 'A', chordPro: '[G]a', authorized: true };

describe('validateSongSubmission', () => {
  it('accepts a complete submission', () => {
    expect(validateSongSubmission(valid)).toEqual({});
  });

  it('explains every missing field', () => {
    expect(
      validateSongSubmission({ title: '', artist: ' ', chordPro: ' ', authorized: false }),
    ).toEqual({
      title: 'Informe o título.',
      artist: 'Informe o artista ou autor.',
      chordPro: 'Escreva a cifra.',
      authorized: 'Confirme a autorização para enviar.',
    });
  });

  it('blocks sheets with errors but not with warnings only', () => {
    expect(validateSongSubmission({ ...valid, chordPro: '[C aberto' }).chordPro).toBe(
      'Corrija os erros da cifra antes de enviar.',
    );
    expect(validateSongSubmission({ ...valid, chordPro: '[xyz]a' })).toEqual({});
  });
});

describe('validateVersionProposal', () => {
  it('accepts a sheet with the rights declaration, without asking for title or artist', () => {
    expect(validateVersionProposal({ chordPro: '[G]a', authorized: true })).toEqual({});
  });

  it('explains what is missing', () => {
    expect(validateVersionProposal({ chordPro: ' ', authorized: false })).toEqual({
      chordPro: 'Escreva a cifra.',
      authorized: 'Confirme a autorização para enviar.',
    });
  });

  it('blocks sheets with errors', () => {
    expect(validateVersionProposal({ chordPro: '[C aberto', authorized: true }).chordPro).toBe(
      'Corrija os erros da cifra antes de enviar.',
    );
  });
});
