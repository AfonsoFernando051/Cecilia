import { RecordingTransactions } from '../../kernel/application/fakes';
import type { MinistryEvent, SetlistItem } from '@missa/domain';
import { describe, expect, it, vi } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { SetlistPdf } from './setlist-pdf';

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

function setup({ pdfExport = true, transposition = true, chordPro = '[C/G]Trecho fictício' } = {}) {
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
  const events = { get: vi.fn(async () => event) };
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
              attribution: 'Crédito de teste',
              permissions: { pdfExport, transposition },
            },
          ],
        ]),
    ),
  };
  return {
    useCase: new SetlistPdf({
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

describe('setlist PDF', () => {
  it('uses the saved draft and applies the granted event key', async () => {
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
          attribution: 'Crédito de teste',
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

  it.each(['draft', 'published'] as const)(
    'keeps only the lyrics and attribution in a %s PDF',
    async (source) => {
      const { useCase } = setup({
        chordPro: '{comment: Solo}\n[C/G]\n{soc: Refrão}\n[C]Tre[D]cho fictício\n{eoc}',
      });
      const pdf = await useCase.prepare('owner', event.id, source, 'lyrics');
      expect(pdf.items[0]).toMatchObject({
        key: null,
        attribution: 'Crédito de teste',
        song: {
          sections: [
            {
              type: 'none',
              lines: [{ kind: 'lyrics', segments: [{ chord: null, lyric: 'Trecho fictício' }] }],
            },
          ],
        },
      });
    },
  );

  it('also requires PDF permission for lyrics', async () => {
    const { useCase } = setup({ pdfExport: false });
    const pdf = await useCase.prepare('owner', event.id, 'published', 'lyrics');
    expect(pdf.items[0]?.song).toBeNull();
  });

  it('checks event membership and draft permissions before reading content', async () => {
    const { useCase, events, access, drafts, catalog } = setup();
    events.get.mockRejectedValueOnce(new ApplicationError('not-found'));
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

  it('omits unlicensed and unavailable sheets and falls back to the original key when needed', async () => {
    const unlicensed = setup({ pdfExport: false });
    const unavailable = setup();
    unavailable.catalog.contents.mockResolvedValueOnce(new Map());
    const original = setup({ transposition: false });
    expect((await unlicensed.useCase.prepare('owner', event.id, 'draft')).items[0]).toMatchObject({
      song: null,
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

  it('rejects a draft that has never been saved', async () => {
    const { useCase, drafts } = setup();
    drafts.readDraft.mockResolvedValueOnce({ draftVersion: 1, draft: { items: [] } });
    await expect(useCase.prepare('owner', event.id, 'draft')).rejects.toMatchObject({
      code: 'setlist-pdf-empty',
    });
  });
});
