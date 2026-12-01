import { describe, expect, it } from 'vitest';
import { validateSongSubmission } from './validate-submission';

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
