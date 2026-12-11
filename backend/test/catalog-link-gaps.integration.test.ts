import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LinkGaps } from '../src/catalog/application/link-gaps';
import { PostgresSongs } from '../src/catalog/infrastructure/postgres-songs';
import { startHarness, type Harness } from './harness';

let api: Harness;
let gaps: LinkGaps;

beforeAll(async () => {
  api = await startHarness();
  gaps = new LinkGaps(new PostgresSongs(api.database));
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const add = async (
  title: string,
  { status = 'published', youtube = null, spotify = null } = {} as {
    status?: string;
    youtube?: string | null;
    spotify?: string | null;
  },
) => {
  const { rows } = await api.database.query<{ id: string }>(
    `INSERT INTO songs (title, artist, status, search_text, youtube_url, spotify_url)
     VALUES ($1, 'Coral Azul', $2, $1, $3, $4) RETURNING id`,
    [title, status, youtube, spotify],
  );
  return rows[0]?.id as string;
};

beforeEach(() => api.database.query('DELETE FROM songs', []));

describe('songs missing a link (ADR-032)', () => {
  it('lists published songs without the service link, with title and credit', async () => {
    const both = await add('Sem nada');
    const onlyYoutube = await add('Só YouTube', { youtube: 'https://youtu.be/abcDEF12_-3' });
    await add('Pendente', { status: 'pending' });
    await add('Retirada', { status: 'removed' });

    const spotify = await gaps.page('spotify', null, 10);
    const youtube = await gaps.page('youtube', null, 10);

    expect(spotify.map((it) => it.id).sort()).toEqual([both, onlyYoutube].sort());
    expect(youtube.map((it) => it.id)).toEqual([both]);
    expect(youtube[0]).toEqual({ id: both, title: 'Sem nada', artist: 'Coral Azul' });
  });

  it('pages by ID, in order, without repeating a song', async () => {
    const ids = [await add('A'), await add('B'), await add('C')].sort();

    const first = await gaps.page('youtube', null, 2);
    const second = await gaps.page('youtube', first.at(-1)?.id ?? null, 2);

    expect(first.map((it) => it.id)).toEqual(ids.slice(0, 2));
    expect(second.map((it) => it.id)).toEqual(ids.slice(2));
  });

  it('lists every published ID without the link, for counting', async () => {
    await add('Pendente', { status: 'pending' });
    await add('Retirada', { status: 'removed' });
    const a = await add('A');
    const b = await add('B', { spotify: 'https://open.spotify.com/track/1234567890123456789012' });

    expect((await gaps.ids('spotify')).sort()).toEqual([a].sort());
    expect((await gaps.ids('youtube')).sort()).toEqual([a, b].sort());
  });
});
