import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

/** Cada proposta numa música nova, para não esbarrar na regra de uma pendente por vez. */
async function propose(
  moments: string[] | null,
  seasons: string[] | null,
  themes: string[] | null,
  genres: string[] | null = null,
) {
  const { rows } = await api.database.query<{ id: string }>(
    "INSERT INTO songs (title, artist, status, search_text) VALUES ('Canção', 'Coral', 'published', 'cancao coral') RETURNING id",
    [],
  );
  return api.database.query(
    `INSERT INTO song_versions (song_id, revision, chordpro, original_key,
       proposed_moments, proposed_seasons, proposed_themes, proposed_genres)
     VALUES ($1, 1, '[G]Letra fictícia', 'G', $2, $3, $4, $5)`,
    [rows[0]?.id, moments, seasons, themes, genres],
  );
}

describe('tags proposed with a version (BR21, ADR-039)', () => {
  it('keeps a proposal of a Mass song, a fellowship one or none at all', async () => {
    await propose(['entrance'], ['advent'], ['mass', 'adoration']);
    await propose([], [], ['fellowship']);
    await propose([], [], []);
    await propose(null, null, null);
  });

  it('refuses a partial proposal', async () => {
    await expect(propose(['entrance'], null, ['mass'])).rejects.toMatchObject({ code: '23514' });
    await expect(propose(null, [], null)).rejects.toMatchObject({ code: '23514' });
  });

  it('refuses values the catalog does not know', async () => {
    await expect(propose(['nope'], [], ['mass'])).rejects.toMatchObject({ code: '23514' });
    await expect(propose([], ['nope'], ['mass'])).rejects.toMatchObject({ code: '23514' });
    await expect(propose([], [], ['nope'])).rejects.toMatchObject({ code: '23514' });
  });

  it('refuses moments and seasons without Mass, and fellowship next to anything else', async () => {
    await expect(propose(['entrance'], [], ['adoration'])).rejects.toMatchObject({
      code: '23514',
    });
    await expect(propose([], ['lent'], [])).rejects.toMatchObject({ code: '23514' });
    await expect(propose([], [], ['fellowship', 'mass'])).rejects.toMatchObject({
      code: '23514',
    });
  });

  it('keeps genres only in a fellowship proposal, and none in the ones from before (BR83)', async () => {
    await propose([], [], ['fellowship'], ['rock', 'reggae']);
    await propose([], [], ['mass'], []);
    await propose([], [], ['fellowship'], null);

    await expect(propose([], [], ['mass'], ['rock'])).rejects.toMatchObject({ code: '23514' });
    await expect(propose([], [], ['fellowship'], ['polca'])).rejects.toMatchObject({
      code: '23514',
    });
    await expect(propose(null, null, null, ['rock'])).rejects.toMatchObject({ code: '23514' });
  });
});
