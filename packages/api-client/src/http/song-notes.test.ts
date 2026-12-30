import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpSongNotesApi } from './song-notes';

describe('the personal song notes over HTTP (BR71)', () => {
  it('lists, writes and removes them', async () => {
    const note = { songId: 's1', text: 'nota longa' };
    const server = fakeServer({
      'GET /me/song-notes': { status: 200, body: [note] },
      'PUT /me/song-notes/s1': { status: 200, body: note },
      'DELETE /me/song-notes/s1': { status: 204 },
    });
    const api = createHttpSongNotesApi(
      createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit'),
    );

    expect(await api.list()).toEqual([note]);
    expect(await api.save('s1', 'nota longa')).toEqual(note);
    await expect(api.remove('s1')).resolves.toBeUndefined();
    expect(server.calls[1]?.body).toEqual({ text: 'nota longa' });
  });
});
