import { RecordingTransactions } from '../../kernel/application/fakes';
import type { MinistryEvent, SetlistItem } from '@missa/domain';
import { describe, expect, it, vi } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { SetlistExport } from './setlist-export';

const event: MinistryEvent = {
  id: 'event',
  ministryId: 'ministry',
  type: 'rehearsal',
  title: 'Ensaio',
  startsAt: '2026-12-10T20:00:00Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Salão',
  status: 'scheduled',
  version: 1,
};
const draftItem: SetlistItem = {
  itemKey: 'draft',
  songId: 'song',
  songVersionId: 'version',
  moment: null,
  momentName: null,
  eventKey: 'D',
};
const publishedItem = { ...draftItem, itemKey: 'published', eventKey: 'C' };

function setup({ chordPro = '[C/G]Trecho fictício' } = {}) {
  const drafts = {
    readDraft: vi.fn(async () => ({ draft: { items: [draftItem] }, draftVersion: 2 })),
    latestRevision: vi.fn(async () => ({
      number: 1,
      id: 'revision',
      items: [publishedItem],
      publishedAt: event.startsAt,
      publishedBy: 'owner',
    })),
  };
  const events = { open: vi.fn(async () => ({ event, guest: false })) };
  const access = { requireCapability: vi.fn(async () => {}) };
  const catalog = {
    contents: vi.fn(
      async () =>
        new Map([
          [
            'version',
            {
              songTitle: 'Cifra de teste',
              originalKey: 'C',
              chordPro,
            },
          ],
        ]),
    ),
  };
  return {
    useCase: new SetlistExport({
      setlists: drafts,
      events,
      access,
      catalog,
      transactions: new RecordingTransactions(),
    }),
    drafts,
    events,
    access,
    catalog,
  };
}

describe('setlist export', () => {
  it('keeps the sounding key and exports the shapes for the capo', async () => {
    const { useCase, drafts } = setup();
    drafts.readDraft.mockResolvedValueOnce({
      draft: { items: [{ ...draftItem, capo: 2 }] },
      draftVersion: 2,
    });
    const file = await useCase.prepare('owner', event.id, 'draft');
    expect(file.items[0]).toMatchObject({
      key: 'D',
      song: { sections: [{ lines: [{ segments: [{ chord: { text: 'C/G' } }] }] }] },
    });
  });
  it('uses the saved draft and applies the event key', async () => {
    const { useCase, access } = setup();
    const pdf = await useCase.prepare('owner', event.id, 'draft');
    expect(access.requireCapability).toHaveBeenCalledWith(
      'owner',
      event.ministryId,
      'manage_setlists',
    );
    expect(pdf).toMatchObject({
      revision: null,
      items: [
        {
          key: 'D',
          song: {
            sections: [
              { lines: [{ segments: [{ chord: { text: 'D/A' }, lyric: 'Trecho fictício' }] }] },
            ],
          },
        },
      ],
    });
  });

  it('uses the published snapshot without requiring draft permissions', async () => {
    const { useCase, access, drafts } = setup();
    const pdf = await useCase.prepare('member', event.id, 'published');
    expect(access.requireCapability).not.toHaveBeenCalled();
    expect(drafts.readDraft).not.toHaveBeenCalled();
    expect(pdf).toMatchObject({ revision: 1, items: [{ key: 'C' }] });
  });

  it('takes the setlist of the first date and shows the date that was asked (BR39)', async () => {
    const { useCase, events, drafts } = setup();
    const sunday = { ...event, id: 'sunday', seriesId: 'saturday' };
    events.open.mockResolvedValue({ event: sunday, guest: false });

    const draft = await useCase.prepare('owner', sunday.id, 'draft');
    await useCase.prepare('member', sunday.id, 'published');

    expect(drafts.readDraft).toHaveBeenCalledWith('saturday', true);
    expect(drafts.latestRevision).toHaveBeenCalledWith('saturday');
    expect(draft.event).toBe(sunday);
  });

  it.each(['draft', 'published'] as const)('keeps only the lyrics in a %s PDF', async (source) => {
    const { useCase } = setup({
      chordPro: '{comment: Solo}\n[C/G]\n{soc: Refrão}\n[C]Tre[D]cho fictício\n{eoc}',
    });
    const pdf = await useCase.prepare('owner', event.id, source, 'lyrics');
    expect(pdf.items[0]).toMatchObject({
      key: null,
      song: {
        sections: [
          {
            type: 'none',
            lines: [{ kind: 'lyrics', segments: [{ chord: null, lyric: 'Trecho fictício' }] }],
          },
        ],
      },
    });
  });

  it('checks event membership and draft permissions before reading content', async () => {
    const { useCase, events, access, drafts, catalog } = setup();
    events.open.mockRejectedValueOnce(new ApplicationError('not-found'));
    await expect(useCase.prepare('outsider', event.id, 'published')).rejects.toMatchObject({
      kind: 'not-found',
    });
    access.requireCapability.mockRejectedValueOnce(new ApplicationError('forbidden'));
    await expect(useCase.prepare('member', event.id, 'draft')).rejects.toMatchObject({
      kind: 'forbidden',
    });
    expect(drafts.readDraft).not.toHaveBeenCalled();
    expect(drafts.latestRevision).not.toHaveBeenCalled();
    expect(catalog.contents).not.toHaveBeenCalled();
  });

  it('omits an unavailable sheet and falls back to the original key when the event key is not a key', async () => {
    const unavailable = setup();
    unavailable.catalog.contents.mockResolvedValueOnce(new Map());
    const original = setup();
    original.drafts.readDraft.mockResolvedValueOnce({
      draft: { items: [{ ...draftItem, eventKey: 'X' }] },
      draftVersion: 2,
    });
    expect((await unavailable.useCase.prepare('owner', event.id, 'draft')).items[0]).toMatchObject({
      title: null,
      song: null,
    });
    expect((await original.useCase.prepare('owner', event.id, 'draft')).items[0]).toMatchObject({
      key: 'C',
      usesOriginalKey: true,
    });
  });

  it('exports a saved draft after the editor removes every song', async () => {
    const { useCase, drafts } = setup();
    drafts.readDraft.mockResolvedValueOnce({ draftVersion: 3, draft: { items: [] } });
    await expect(useCase.prepare('owner', event.id, 'draft')).resolves.toMatchObject({ items: [] });
  });

  it('says whether the file carries the chords or only the lyrics', async () => {
    const { useCase } = setup();

    expect((await useCase.prepare('owner', event.id, 'published')).content).toBe('chords');
    expect((await useCase.prepare('owner', event.id, 'published', 'lyrics')).content).toBe(
      'lyrics',
    );
  });

  it('keeps each part of the song apart when only the lyrics go, so a slide can hold one', async () => {
    const { useCase } = setup({
      chordPro: [
        '[G]Primeiro verso fictício',
        '',
        '{start_of_chorus}',
        '[C]Refrão fictício',
        '{end_of_chorus}',
      ].join('\n'),
    });

    const { items } = await useCase.prepare('owner', event.id, 'published', 'lyrics');

    expect(items[0]?.song?.sections.map(({ type, lines }) => ({ type, lines }))).toEqual([
      {
        type: 'none',
        lines: [
          { kind: 'lyrics', segments: [{ lyric: 'Primeiro verso fictício', chord: null }] },
          { kind: 'empty' },
        ],
      },
      {
        type: 'none',
        lines: [{ kind: 'lyrics', segments: [{ lyric: 'Refrão fictício', chord: null }] }],
      },
    ]);
  });

  it('rejects a draft that has never been saved', async () => {
    const { useCase, drafts } = setup();
    drafts.readDraft.mockResolvedValueOnce({ draftVersion: 1, draft: { items: [] } });
    await expect(useCase.prepare('owner', event.id, 'draft')).rejects.toMatchObject({
      code: 'setlist-export-empty',
    });
  });
});
