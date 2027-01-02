import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpSongImportsApi } from './song-imports';

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpSongImportsApi(send) };
}

describe('song imports over HTTP', () => {
  it('sends the song with the choice to publish it', async () => {
    const answer = { songId: 's1', status: 'published' };
    const { api, server } = setup({ 'POST /song-imports': { status: 201, body: answer } });
    const song = {
      title: 'Canção',
      artists: ['Autor'],
      chordPro: '[G]Luz',
      originalKey: 'G',
      moments: [],
    };

    await expect(api.import({ song, publish: true })).resolves.toEqual(answer);
    expect(server.calls[0]?.body).toMatchObject({ song, publish: true });
  });

  it('asks for the text of a video with its address in the body, not in the path', async () => {
    const video = { title: 'Canção', channelTitle: 'Canal', description: 'LETRA E CIFRA' };
    const { api, server } = setup({
      'POST /song-imports/video-texts': { status: 200, body: video },
    });
    const url = 'https://youtu.be/abcDEF12_-3';

    await expect(api.videoText(url)).resolves.toEqual(video);
    expect(server.calls[0]?.body).toEqual({ url });
  });
});
