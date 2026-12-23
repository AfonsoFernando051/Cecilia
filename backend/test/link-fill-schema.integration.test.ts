import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

let api: Harness;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const insertRequest = (userId: string, state: string) =>
  api.database.query(
    `INSERT INTO catalog_link_requests (requested_by, state, completed_at)
     VALUES ($1, $2::text, CASE WHEN $2::text = 'completed' THEN clock_timestamp() END)`,
    [userId, state],
  );

describe('link fill schema (ADR-032)', () => {
  it('keeps at most one open request, however many completed ones exist', async () => {
    const { userId } = await account();
    await insertRequest(userId, 'completed');
    await insertRequest(userId, 'completed');
    await insertRequest(userId, 'open');
    await expect(insertRequest(userId, 'open')).rejects.toMatchObject({ code: '23505' });
  });

  it('rejects an unknown state, negative counters and a completed request without a date', async () => {
    const { userId } = await account();
    await expect(insertRequest(userId, 'running')).rejects.toMatchObject({ code: '23514' });
    await expect(
      api.database.query(
        'INSERT INTO catalog_link_requests (requested_by, failed) VALUES ($1, -1)',
        [userId],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('requires the completion date exactly when the request is completed', async () => {
    const { userId } = await account();
    await expect(
      api.database.query(
        "INSERT INTO catalog_link_requests (requested_by, state) VALUES ($1, 'completed')",
        [userId],
      ),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      api.database.query(
        'INSERT INTO catalog_link_requests (requested_by, completed_at) VALUES ($1, now())',
        [userId],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('keeps one stored answer per service and song, and drops it with the song', async () => {
    const { rows } = await api.database.query<{ id: string }>(
      "INSERT INTO songs (title, artist, status, search_text) VALUES ('Canção', 'Coral', 'published', 'cancao coral') RETURNING id",
      [],
    );
    const songId = rows[0]?.id;
    const store = (provider: string) =>
      api.database.query(
        "INSERT INTO catalog_link_searches (provider, song_id, candidates) VALUES ($1, $2, '[]')",
        [provider, songId],
      );
    await store('youtube');
    await store('spotify');
    await expect(store('youtube')).rejects.toMatchObject({ code: '23505' });
    await expect(store('deezer')).rejects.toMatchObject({ code: '23514' });
    await api.database.query('DELETE FROM songs WHERE id = $1', [songId]);
    const left = await api.database.query(
      'SELECT 1 FROM catalog_link_searches WHERE song_id = $1',
      [songId],
    );
    expect(left.rowCount).toBe(0);
  });
});
