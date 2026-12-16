import { parseChordPro } from '@missa/chords';
import { describe, expect, it } from 'vitest';
import type { SetlistExportDocument, SetlistExportItem } from '../application/setlist-export';
import { renderSetlistPdf } from './render-setlist-pdf';

const event: SetlistExportDocument['event'] = {
  id: 'event',
  ministryId: 'ministry',
  type: 'rehearsal',
  title: 'Ensaio de exemplo',
  startsAt: '2026-12-10T20:00:00Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Salão',
  status: 'scheduled',
  version: 1,
};

function song(number: number, lines = 1): SetlistExportItem {
  return {
    item: {
      itemKey: String(number),
      songId: String(number),
      songVersionId: String(number),
      eventKey: 'C',
      moment: null,
      momentName: null,
    },
    title: `Música fictícia ${number}`,
    key: 'C',
    usesOriginalKey: false,
    song: parseChordPro(Array.from({ length: lines }, () => '[C]Trecho de exemplo').join('\n')),
  };
}

async function pageCount(items: readonly SetlistExportItem[]) {
  const pdf = await renderSetlistPdf({ event, content: 'chords', revision: null, items });
  return [...pdf.toString('latin1').matchAll(/\/Type \/Page\b/g)].length;
}

describe('setlist PDF pagination', () => {
  it('starts each song on a separate page without adding a cover page', async () => {
    expect(await pageCount([song(1), song(2), song(3)])).toBe(3);
  });

  it('starts the next song after all the pages of a long song', async () => {
    expect(await pageCount([song(1, 40), song(2)])).toBe(3);
  });

  it('keeps the event information on a page for an empty draft', async () => {
    expect(await pageCount([])).toBe(1);
  });
});
