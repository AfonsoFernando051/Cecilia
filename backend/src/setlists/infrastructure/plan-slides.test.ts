import { parseChordPro } from '@missa/chords';
import type { SetlistItem } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import type { SetlistExportDocument, SetlistExportItem } from '../application/setlist-export';
import { planSlides } from './plan-slides';

const event: SetlistExportDocument['event'] = {
  id: 'event',
  ministryId: 'ministry',
  type: 'mass',
  title: 'Missa de exemplo',
  startsAt: '2026-12-20T12:00:00Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Capela fictícia',
  status: 'scheduled',
  version: 1,
};

const item: SetlistItem = {
  itemKey: '1',
  songId: 'song',
  songVersionId: 'version',
  eventKey: 'G',
  moment: 'entrance',
  momentName: null,
};

function entry(chordPro: string | null, extra: Partial<SetlistExportItem> = {}): SetlistExportItem {
  return {
    item,
    title: chordPro === null ? null : 'Canto fictício',
    key: null,
    usesOriginalKey: false,
    song: chordPro === null ? null : parseChordPro(chordPro),
    ...extra,
  };
}

function lyrics(...lines: string[]) {
  return { kind: 'lyrics' as const, lines };
}

function document(
  content: SetlistExportDocument['content'],
  items: SetlistExportItem[],
): SetlistExportDocument {
  return { event, content, revision: 3, items };
}

describe('setlist slides', () => {
  it('opens with the event: what the file is, the title, when, where and how many songs', () => {
    expect(planSlides(document('lyrics', []))).toEqual([
      {
        kind: 'cover',
        status: 'Publicado · Revisão 3',
        title: 'Missa de exemplo',
        details: ['20 de dezembro de 2026 às 09:00', 'Capela fictícia', '0 músicas'],
      },
    ]);
  });

  it('opens each song with its moment and title, then gives each stanza a slide', () => {
    const song = entry(
      [
        'Primeira linha fictícia',
        'Segunda linha fictícia',
        '',
        'Terceira linha fictícia',
        '{start_of_chorus}',
        'Refrão fictício',
        '{end_of_chorus}',
      ].join('\n'),
    );

    expect(planSlides(document('lyrics', [song])).slice(1)).toEqual([
      { kind: 'song', label: '1. Entrada', title: 'Canto fictício', details: [] },
      lyrics('Primeira linha fictícia', 'Segunda linha fictícia'),
      lyrics('Terceira linha fictícia'),
      lyrics('Refrão fictício'),
    ]);
  });

  it('splits a long stanza into even slides of at most six lines', () => {
    const lines = Array.from({ length: 8 }, (_, index) => `Linha fictícia ${index + 1}`);

    const slides = planSlides(document('lyrics', [entry(lines.join('\n'))])).slice(2);

    expect(slides).toEqual([lyrics(...lines.slice(0, 4)), lyrics(...lines.slice(4))]);
  });

  it('leaves out of the lyrics what is not sung', () => {
    const song = entry(['{comment: Bis}', 'Linha fictícia   ', '[G] [D]', '   '].join('\n'));

    expect(planSlides(document('lyrics', [song])).slice(2)).toEqual([lyrics('Linha fictícia')]);
  });

  it('with the chords, shows the key and puts each line under its chords, with the part', () => {
    const song = entry(
      [
        '{start_of_chorus}',
        '[G]Refrão [D]fictício',
        '{comment: Duas vezes}',
        '{end_of_chorus}',
      ].join('\n'),
      { key: 'G', usesOriginalKey: false },
    );

    expect(planSlides(document('chords', [song])).slice(1)).toEqual([
      { kind: 'song', label: '1. Entrada', title: 'Canto fictício', details: ['Tom · G'] },
      {
        kind: 'sheet',
        part: 'Refrão',
        lines: [
          { kind: 'chords', text: 'G      D' },
          { kind: 'lyrics', text: 'Refrão fictício' },
          { kind: 'note', text: 'Duas vezes' },
        ],
      },
    ]);
  });

  it('fits at most twelve lines of chords and lyrics on a slide, never parting a chord from its lyric', () => {
    const lines = Array.from({ length: 7 }, (_, index) => `[C]Linha ${index + 1}`);

    const sheets = planSlides(document('chords', [entry(lines.join('\n'))])).slice(2);

    expect(sheets.map((slide) => (slide.kind === 'sheet' ? slide.lines.length : 0))).toEqual([
      6, 8,
    ]);
    expect(sheets[1]?.kind === 'sheet' && sheets[1].lines.slice(0, 2)).toEqual([
      { kind: 'chords', text: 'C' },
      { kind: 'lyrics', text: 'Linha 4' },
    ]);
  });

  it('keeps the place of a song taken out of the catalog', () => {
    expect(planSlides(document('chords', [entry(null)])).slice(1)).toEqual([
      {
        kind: 'song',
        label: '1. Entrada',
        title: 'Música indisponível',
        details: ['Cifra indisponível no catálogo.'],
      },
    ]);
  });
});
