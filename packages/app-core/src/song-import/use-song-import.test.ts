import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { MAX_VIDEO_LINKS, useSongImport } from './use-song-import';

const asModerator = { userId: MOCK_IDS.users.carla };
const sheet = (title: string) => `${title}\nAutor Exemplo\nTom: G\n\nG\nLuz`;
const LINK = 'https://youtu.be/abcDEF12_-3';

async function start() {
  const rendered = await renderCoreHook(() => useSongImport(), asModerator);
  const { result } = rendered;
  return {
    ...rendered,
    addText: (text: string) =>
      act(() => {
        result.current.addText(text, 'sheet');
      }),
    declare: () => act(() => result.current.setAuthorized(true)),
    send: () => act(() => result.current.send()),
  };
}

describe('useSongImport', () => {
  it('sends and publishes every song of the batch', async () => {
    const { result, mock, addText, declare, send } = await start();
    addText(sheet('Canção Um'));
    addText(sheet('Canção Dois'));
    declare();
    await send();

    expect(result.current.items.map(({ status }) => status)).toEqual(['published', 'published']);
    for (const { songId } of result.current.items) {
      expect((await mock.client.songs.get(songId ?? '')).song.status).toBe('published');
    }
    expect(result.current.totals).toEqual({ pending: 0, published: 2, queued: 0, failed: 0 });
  });

  it('leaves the songs in the queue when asked to', async () => {
    const { result, mock, addText, declare, send } = await start();
    addText(sheet('Canção Um'));
    declare();
    act(() => result.current.setPublishNow(false));
    await send();

    const [item] = result.current.items;
    expect(item?.status).toBe('queued');
    expect((await mock.client.songs.get(item?.songId ?? '')).song.status).toBe('pending');
  });

  it('sends nothing without the declaration for the batch', async () => {
    const { result, mock, addText, send } = await start();
    const submit = vi.spyOn(mock.client.songImports, 'import');
    addText(sheet('Canção Um'));
    await send();

    expect(result.current.authorizationError).toBe('Confirme a autorização para enviar.');
    expect(submit).not.toHaveBeenCalled();
    expect(result.current.items[0]?.status).toBe('ready');
  });

  it('points the invalid song and still sends the others', async () => {
    const { result, addText, declare, send } = await start();
    addText('Só letra');
    addText(sheet('Canção Dois'));
    declare();
    await send();

    const [invalid, valid] = result.current.items;
    expect(invalid).toMatchObject({
      status: 'failed',
      errors: { title: 'Informe o título.', artists: 'Informe o artista ou autor.' },
    });
    expect(valid?.status).toBe('published');
  });

  it('does not send a song that the Library already has, nor one twice in the batch', async () => {
    const { result, addText, declare, send } = await start();
    addText(sheet('Canção Um'));
    addText(sheet('CANCAO UM'));
    declare();
    await send();

    expect(result.current.items.map(({ status }) => status)).toEqual(['published', 'failed']);
    expect(result.current.items[1]?.failure).toMatch(/Já existe na Biblioteca/);
  });

  it('does not send a song that already waits in the queue', async () => {
    const { result, addText, declare, send } = await start();
    addText(sheet('Canção Um'));
    declare();
    act(() => result.current.setPublishNow(false));
    await send();
    addText(sheet('Canção Um'));
    declare();
    await send();

    expect(result.current.items[1]?.failure).toMatch(/Já está na fila/);
  });

  it('tries again only what failed', async () => {
    const { result, mock, addText, declare, send } = await start();
    const importSong = vi.spyOn(mock.client.songImports, 'import');
    importSong.mockRejectedValueOnce(new ApiError('network'));
    addText(sheet('Canção Um'));
    addText(sheet('Canção Dois'));
    declare();
    await send();
    expect(result.current.items.map(({ status }) => status)).toEqual(['failed', 'published']);

    await send();
    expect(result.current.items.map(({ status }) => status)).toEqual(['published', 'published']);
    expect(importSong).toHaveBeenCalledTimes(3);
  });

  it('does not change a song already sent', async () => {
    const { result, addText, declare, send } = await start();
    addText(sheet('Canção Um'));
    declare();
    await send();
    const id = result.current.items[0]?.id ?? 0;
    act(() => result.current.edit(id, { title: 'Outra' }));

    expect(result.current.items[0]?.draft.title).toBe('Canção Um');
  });

  it('asks for the declaration again when the batch gains a song', async () => {
    const { result, addText, declare } = await start();
    addText(sheet('Canção Um'));
    declare();
    addText(sheet('Canção Dois'));

    expect(result.current.authorized).toBe(false);
  });

  it('reads the videos of the links and explains the ones that gave no song', async () => {
    const { result, mock } = await start();
    const videoText = vi.spyOn(mock.client.songImports, 'videoText');
    const links = `${LINK}\n\nhttps://example.com/a\n${LINK}?si=1`;
    await act(() => result.current.addVideos(links));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.draft).toMatchObject({
      title: 'Canção do Vídeo Fictício',
      youtube: LINK,
    });
    expect(result.current.linkFailures).toEqual([
      { link: 'https://example.com/a', reason: 'invalid' },
      { link: `${LINK}?si=1`, reason: 'repeated' },
    ]);
    expect(videoText).toHaveBeenCalledTimes(1);
  });

  it.each([
    [new ApiError('conflict', 'video-import-unavailable'), 'unavailable'],
    [new ApiError('not_found', 'video-not-found'), 'notFound'],
    [new ApiError('server', 'video-service-busy'), 'busy'],
  ])('says why a video could not be read (%s)', async (error, reason) => {
    const { result, mock } = await start();
    vi.spyOn(mock.client.songImports, 'videoText').mockRejectedValue(error);
    await act(() => result.current.addVideos(LINK));

    expect(result.current.linkFailures).toEqual([{ link: LINK, reason }]);
  });

  it('refuses too many links at once', async () => {
    const { result } = await start();
    const links = Array.from({ length: MAX_VIDEO_LINKS + 1 }, () => LINK).join('\n');
    await act(() => result.current.addVideos(links));

    expect(result.current.tooManyLinks).toBe(true);
    expect(result.current.items).toEqual([]);
  });
});
