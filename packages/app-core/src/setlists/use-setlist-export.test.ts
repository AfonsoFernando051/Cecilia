import type { SetlistState } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSetlistExport } from './use-setlist-export';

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
  const exportFile = vi.fn(async () => bytes);
  const saveFile = vi.fn(async () => {});
  const { result } = await renderCoreHook(() => useSetlistExport(eventId, state), {
    offline,
    services: { saveFile },
    setup: (mock) => {
      mock.client.setlists.exportFile = exportFile;
    },
  });
  return { result, exportFile, saveFile, bytes };
}

describe('useSetlistExport', () => {
  it('offers both saved sources and passes the downloaded PDF to the platform', async () => {
    const { result, exportFile, saveFile, bytes } = await setup();
    expect(result.current?.actions.map(({ source }) => source)).toEqual(['draft', 'published']);

    await act(() => result.current?.run('pdf', 'draft', 'lyrics'));
    expect(exportFile).toHaveBeenCalledWith(eventId, 'pdf', 'draft', 'lyrics');
    expect(saveFile).toHaveBeenCalledWith(
      bytes,
      'Missa das 10h - 06-12-2026 - Somente letra - Rascunho.pdf',
      'application/pdf',
    );
  });

  it('passes a PowerPoint to the platform with its own name and type', async () => {
    const { result, exportFile, saveFile, bytes } = await setup();

    await act(() => result.current?.run('pptx', 'published', 'chords'));

    expect(exportFile).toHaveBeenCalledWith(eventId, 'pptx', 'published', 'chords');
    expect(saveFile).toHaveBeenCalledWith(
      bytes,
      'Missa das 10h - 06-12-2026 - Com cifra.pptx',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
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
    const { result, exportFile } = await setup(saved, true);
    expect(result.current?.offline).toBe(true);
    await act(() => result.current?.run('pptx', 'draft', 'lyrics'));
    expect(exportFile).not.toHaveBeenCalled();
  });

  it('reports a failed export and allows retry', async () => {
    const { result, exportFile, saveFile } = await setup();
    exportFile.mockRejectedValueOnce(new Error('network'));
    await act(() => result.current?.run('pptx', 'published', 'chords'));
    expect(saveFile).not.toHaveBeenCalled();
    expect(result.current?.pending).toBe(false);
    expect(result.current?.error).toMatch(/exportar o repertório/);

    await act(() => result.current?.run('pptx', 'published', 'chords'));
    expect(saveFile).toHaveBeenCalledOnce();
    expect(result.current?.error).toBe(false);
  });
});
