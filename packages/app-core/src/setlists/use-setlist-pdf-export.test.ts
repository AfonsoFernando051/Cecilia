import type { SetlistState } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSetlistPdfExport } from './use-setlist-pdf-export';

const eventId = MOCK_IDS.events.sundayMass;
const item = {
  itemKey: 'one',
  songId: 'song',
  songVersionId: 'version',
  eventKey: 'C',
  moment: null,
  momentName: null,
};
const saved: SetlistState = {
  // O repertório compartilhado pode ter sido lido por outra data do evento (BR39).
  eventId: 'first-date',
  draft: { items: [item] },
  draftVersion: 2,
  canEdit: true,
  canPublish: true,
  published: {
    id: 'revision',
    number: 1,
    items: [item],
    publishedAt: '2026-12-10T20:00:00Z',
    publishedBy: 'editor',
  },
};

async function setup(state = saved, offline = false) {
  const bytes = new ArrayBuffer(8);
  const exportPdf = vi.fn(async () => bytes);
  const savePdf = vi.fn(async () => {});
  const { result } = await renderCoreHook(() => useSetlistPdfExport(eventId, state), {
    offline,
    services: { savePdf },
    setup: (mock) => {
      mock.client.setlists.exportPdf = exportPdf;
    },
  });
  return { result, exportPdf, savePdf, bytes };
}

describe('useSetlistPdfExport', () => {
  it('offers both saved sources and passes the downloaded file to the platform', async () => {
    const { result, exportPdf, savePdf, bytes } = await setup();
    expect(result.current?.actions.map(({ source }) => source)).toEqual(['draft', 'published']);

    await act(() => result.current?.run('draft', 'lyrics'));
    expect(exportPdf).toHaveBeenCalledWith(eventId, 'draft', 'lyrics');
    expect(savePdf).toHaveBeenCalledWith(bytes, expect.stringMatching(/-rascunho-letra\.pdf$/));
  });

  it('offers only the publication to members who cannot edit', async () => {
    const { result } = await setup({ ...saved, canEdit: false });
    expect(result.current?.actions.map(({ source }) => source)).toEqual(['published']);
  });

  it('hides the action before anything has been saved or published', async () => {
    const { result } = await setup({
      ...saved,
      draftVersion: 1,
      published: null,
      draft: { items: [] },
    });
    expect(result.current).toBeNull();
  });

  it('offers a draft that was saved after removing all its songs', async () => {
    const { result } = await setup({ ...saved, published: null, draft: { items: [] } });
    expect(result.current?.actions.map(({ source }) => source)).toEqual(['draft']);
  });

  it('does not request an export while offline', async () => {
    const { result, exportPdf } = await setup(saved, true);
    expect(result.current?.offline).toBe(true);
    await act(() => result.current?.run('draft', 'lyrics'));
    expect(exportPdf).not.toHaveBeenCalled();
  });

  it('reports a failed export and allows retry', async () => {
    const { result, exportPdf, savePdf } = await setup();
    exportPdf.mockRejectedValueOnce(new Error('network'));
    await act(() => result.current?.run('published', 'chords'));
    expect(savePdf).not.toHaveBeenCalled();
    expect(result.current?.error).toMatch(/exportar o PDF/);

    await act(() => result.current?.run('published', 'chords'));
    expect(savePdf).toHaveBeenCalledOnce();
    expect(result.current?.error).toBe(false);
  });
});
