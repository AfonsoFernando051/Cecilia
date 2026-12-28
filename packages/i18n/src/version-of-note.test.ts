import { describe, expect, it } from 'vitest';
import { ptBR as t, versionOfNote } from './index';

describe('versionOfNote', () => {
  it('names what the version is and its principal song', () => {
    const main = { id: 's1', title: 'Canção Fictícia', artist: 'Autor Um' };

    expect(versionOfNote({ kind: 'simplified', main }, t)).toBe(
      'Versão simplificada: Canção Fictícia — Autor Um',
    );
  });

  it('says only the kind when the principal left the library', () => {
    expect(versionOfNote({ kind: 'riff', main: null }, t)).toBe('Versão riff');
  });

  it('says the song is the principal one when it is a version of none', () => {
    expect(versionOfNote(null, t)).toBe('Principal');
  });
});
