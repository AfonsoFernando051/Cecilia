import { afterAll, beforeAll, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { setlistFixtures } from './setlist-fixtures';
import { applyRow, byOperator, bySession } from '../scripts/catalog-enrichment/apply';
import { selectBatch } from '../scripts/catalog-enrichment/batch';
let api: Harness;
beforeAll(async () => {
  api = await startHarness();
}, 30000);
afterAll(async () => {
  await api?.stop();
});
it('applies from the published snapshot, checks the moderator, preserves concurrent edits and audits once', async () => {
  const { publishedSong } = setlistFixtures(() => api);
  const { judge, author, songId, versionId } = await publishedSong('Canção do piloto');
  await api.database.query("UPDATE songs SET moments='{}',themes='{}' WHERE id=$1", [songId]);
  const [snapshot] = await selectBatch(api.database, [], 20);
  if (!snapshot) throw Error('Missing test snapshot');
  expect(snapshot).toMatchObject({ id: songId, versionId });
  const row = {
    id: songId,
    título: 'Canção do piloto',
    artista: 'Autor fictício',
    categorias: 'Missa',
    momentos: 'Comunhão',
    confiança: 'alta',
    motivo: 'Teste',
    youtube: 'https://youtu.be/abcDEF12_-3',
    spotify: '',
  };
  await expect(applyRow(api, bySession(api, author.token), row, snapshot)).rejects.toThrow();
  await api.database.query("UPDATE songs SET themes='{adoration}' WHERE id=$1", [songId]);
  expect(await applyRow(api, bySession(api, judge.token), row, snapshot)).toBe('revisar');
  await api.database.query("UPDATE songs SET themes='{mass}',seasons='{lent}' WHERE id=$1", [
    songId,
  ]);
  expect(
    await applyRow(api, bySession(api, judge.token), row, { ...snapshot, versionId: 'old' }),
  ).toBe('revisar');
  expect(await applyRow(api, bySession(api, judge.token), row, snapshot)).toBe('aplicada');
  expect(await applyRow(api, bySession(api, judge.token), row, snapshot)).toBe('já preenchida');
  expect(
    (
      await api.database.query('SELECT moments,themes,seasons,youtube_url FROM songs WHERE id=$1', [
        songId,
      ])
    ).rows[0],
  ).toEqual({
    moments: ['communion'],
    themes: ['mass'],
    seasons: ['lent'],
    youtube_url: row.youtube,
  });
  expect(
    (await api.database.query('SELECT id FROM song_versions WHERE song_id=$1', [songId])).rows,
  ).toEqual([{ id: versionId }]);
  expect(
    (
      await api.database.query(
        "SELECT id FROM audit_events WHERE song_id=$1 AND action IN ('links-changed','tags-changed')",
        [songId],
      )
    ).rowCount,
  ).toBe(2);
});
it('preserves a deletion made by moderation after the snapshot', async () => {
  const { judge, songId } = await setlistFixtures(() => api).publishedSong('Segunda música');
  const snapshot = (await selectBatch(api.database, [], 20)).find((s) => s.id === songId);
  if (!snapshot) throw Error('Missing test snapshot');
  await api.database.query("UPDATE songs SET themes='{}',moments='{}' WHERE id=$1", [songId]);
  const row = {
    id: songId,
    título: snapshot.title,
    artista: snapshot.artist,
    categorias: 'Missa',
    momentos: 'Entrada',
    confiança: 'alta',
    motivo: 'Teste',
    youtube: '',
    spotify: '',
  };
  expect(await applyRow(api, bySession(api, judge.token), row, snapshot)).toBe('revisar');
});
it('lets a local operator write as a named account only while it is a moderator', async () => {
  const { judge, author, songId } = await setlistFixtures(() => api).publishedSong('Terceira');
  const snapshot = (await selectBatch(api.database, [], 20)).find((s) => s.id === songId);
  if (!snapshot) throw Error('Missing test snapshot');
  const emailOf = async (id: string) => {
    const { rows } = await api.database.query<{ email: string }>(
      'SELECT email FROM users WHERE id=$1',
      [id],
    );
    return rows[0]?.email ?? '';
  };
  const row = {
    id: songId,
    título: snapshot.title,
    artista: snapshot.artist,
    categorias: '',
    momentos: '',
    confiança: 'baixa',
    motivo: 'A classificar.',
    youtube: 'https://youtu.be/abcDEF12_-3',
    spotify: '',
  };
  await expect(
    applyRow(api, byOperator(api, await emailOf(author.userId)), row, snapshot),
  ).rejects.toThrow();
  expect(await applyRow(api, byOperator(api, await emailOf(judge.userId)), row, snapshot)).toBe(
    'aplicada',
  );
  expect(
    (
      await api.database.query(
        "SELECT actor_id FROM audit_events WHERE song_id=$1 AND action='links-changed'",
        [songId],
      )
    ).rows,
  ).toEqual([{ actor_id: judge.userId }]);
});
