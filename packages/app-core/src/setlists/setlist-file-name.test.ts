import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { setlistFileName } from './setlist-file-name';

const event = {
  title: 'Missa de Domingo',
  // 22h do dia 9 em São Paulo, já dia 10 em UTC.
  startsAt: '2027-01-10T01:00:00.000Z',
  timezone: 'America/Sao_Paulo',
};
const published = { file: 'pdf', source: 'published', content: 'chords' } as const;
const nameOf = (title: string) => setlistFileName({ ...event, title }, published, ptBR);

describe('setlistFileName', () => {
  it('names the file after the event, its local day and the content', () => {
    expect(setlistFileName(event, published, ptBR)).toBe(
      'Missa de Domingo - 09-01-2027 - Com cifra.pdf',
    );
    expect(setlistFileName(event, { ...published, file: 'pptx', content: 'lyrics' }, ptBR)).toBe(
      'Missa de Domingo - 09-01-2027 - Somente letra.pptx',
    );
  });

  it('marks the draft, so it is not mistaken for the publication', () => {
    expect(setlistFileName(event, { ...published, source: 'draft' }, ptBR)).toBe(
      'Missa de Domingo - 09-01-2027 - Com cifra - Rascunho.pdf',
    );
  });

  it('keeps accents and replaces what file systems refuse', () => {
    expect(nameOf('Celebração: São João / 19h?')).toBe(
      'Celebração - São João - 19h - 09-01-2027 - Com cifra.pdf',
    );
    expect(nameOf('..\\100% "Coral"\n#1')).toBe('100 - Coral - 1 - 09-01-2027 - Com cifra.pdf');
  });

  it('keeps times and dates in the title readable', () => {
    expect(nameOf('Missa 19:30 de 10/01')).toBe(
      'Missa 19h30 de 10-01 - 09-01-2027 - Com cifra.pdf',
    );
  });

  it('shortens a long title without splitting a character', () => {
    expect(nameOf('🎵'.repeat(70))).toBe(`${'🎵'.repeat(48)} - 09-01-2027 - Com cifra.pdf`);
  });

  it('falls back to a generic name when nothing in the title can be used', () => {
    expect(nameOf('???')).toBe('Repertório - 09-01-2027 - Com cifra.pdf');
  });
});
