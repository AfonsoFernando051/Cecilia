import { parseChordPro } from '@missa/chords';
import { describe, expect, it } from 'vitest';
import type { SetlistExportDocument } from '../application/setlist-export';
import { readZip } from './read-zip';
import { renderSetlistSlides } from './render-setlist-slides';

const document: SetlistExportDocument = {
  event: {
    id: 'event',
    ministryId: 'ministry',
    type: 'rehearsal',
    title: 'Ensaio de exemplo',
    startsAt: '2026-12-10T20:00:00Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Salão fictício',
    status: 'scheduled',
    version: 1,
  },
  content: 'lyrics',
  revision: null,
  items: [
    {
      item: {
        itemKey: '1',
        songId: 'song',
        songVersionId: 'version',
        eventKey: 'C',
        moment: null,
        momentName: null,
      },
      title: 'Canto fictício',
      key: null,
      usesOriginalKey: false,
      song: parseChordPro('Primeira estrofe fictícia\n\nSegunda estrofe fictícia'),
    },
  ],
};

describe('setlist slides file', () => {
  it('packs the cover, the opening of the song and one slide per stanza into a PowerPoint', async () => {
    const files = new Map(readZip(await renderSetlistSlides(document)));

    expect([...files.keys()].filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path))).toEqual([
      'ppt/slides/slide1.xml',
      'ppt/slides/slide2.xml',
      'ppt/slides/slide3.xml',
      'ppt/slides/slide4.xml',
    ]);
    expect(files.get('ppt/slides/slide1.xml')).toContain('Ensaio de exemplo');
    expect(files.get('ppt/slides/slide2.xml')).toContain('Canto fictício');
    expect(files.get('ppt/slides/slide4.xml')).toContain('Segunda estrofe fictícia');
  });
});
