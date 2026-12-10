import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { prepare, propose, readApproved, localTarget, type Snapshot } from './batch';
import { RecordingSearch } from './providers';
import { decodeCsv, encodeCsv } from './proposals';
import { SearchJournal } from './journal';
const folders: string[] = [];
afterEach(() => {
  for (const f of folders.splice(0)) rmSync(f, { recursive: true, force: true });
});
const song: Snapshot = {
  id: '00000000-0000-4000-8000-000000000001',
  versionId: 'v1',
  title: 'Teste',
  artist: 'Azul',
  youtube: null,
  spotify: null,
  themes: [],
  moments: [],
};
it('resumes a prepared batch, excludes assigned ids and distinguishes unavailable searches from misses', async () => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-batch-'));
  folders.push(root);
  const load = vi.fn(async () => [song]);
  await prepare(root, 'piloto', load);
  await prepare(root, 'piloto', load);
  expect(load).toHaveBeenCalledTimes(1);
  const next = vi.fn(async () => []);
  await prepare(root, 'lote-2', next);
  expect(next).toHaveBeenCalledWith([song.id]);
  const dir = join(root, 'piloto');
  const classification = join(dir, 'classificacao.csv');
  const [row] = decodeCsv(readFileSync(classification, 'utf8'));
  if (!row) throw Error('missing');
  writeFileSync(
    classification,
    encodeCsv([
      { ...row, categorias: 'Adoração', confiança: 'alta', motivo: 'Oração de adoração.' },
    ]),
  );
  const journal = new SearchJournal(':memory:');
  const summary = await propose(dir, new RecordingSearch({}), journal);
  expect(summary).toMatchObject({
    processadas: 1,
    youtube: { pending: 1, missing: 0 },
    spotify: { pending: 1, missing: 0 },
  });
  const file = join(dir, 'propostas.csv');
  expect(readApproved(dir, file)[0]?.row.motivo).toContain('credenciais');
  writeFileSync(file, encodeCsv([{ ...row, título: 'Alterado' }]));
  expect(() => readApproved(dir, file)).toThrow();
  journal.close();
});
it('rejects remote, production and connection string overrides before connecting', () => {
  expect(localTarget({ DATABASE_URL: 'postgres://localhost/missa' })).toBeTruthy();
  for (const url of [
    'postgres://remote/db',
    'postgres://localhost/prod',
    'postgres://localhost/db?host=remote',
  ])
    expect(() => localTarget({ DATABASE_URL: url })).toThrow();
  expect(() =>
    localTarget({ DATABASE_URL: 'postgres://localhost/db', NODE_ENV: 'production' }),
  ).toThrow();
});
it('recovers a completed search even if credentials are temporarily unavailable', async () => {
  const journal = new SearchJournal(':memory:');
  const root = mkdtempSync(join(tmpdir(), 'catalog-batch-'));
  folders.push(root);
  await prepare(root, 'cache', async () => [song]);
  await journal.lookup('youtube', song, async () => [
    { id: { videoId: 'abcDEF12_-3' }, snippet: { title: 'Teste', channelTitle: 'Azul' } },
  ]);
  const result = await propose(join(root, 'cache'), new RecordingSearch({}), journal);
  expect(result.youtube.found).toBe(1);
  journal.close();
});
it('refuses PG environment overrides that could redirect a connection or its backup', () => {
  for (const extra of [
    { PGPORT: '5999' },
    { PGOPTIONS: '-c search_path=other' },
    { PGDATABASE: 'other' },
    { PGSERVICE: 'other' },
  ])
    expect(() => localTarget({ DATABASE_URL: 'postgres://localhost/db', ...extra })).toThrow();
});
it('spends no search on a credit that the matching rules could never accept', async () => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-batch-'));
  folders.push(root);
  await prepare(root, 'creditos', async () => [
    { ...song, artist: 'Autor Desconhecido' },
    { ...song, id: '00000000-0000-4000-8000-000000000002', artist: 'Azul / Verde' },
  ]);
  const api = new RecordingSearch({
    YOUTUBE_API_KEY: 'fake',
    SPOTIFY_CLIENT_ID: 'fake',
    SPOTIFY_CLIENT_SECRET: 'fake',
  });
  const youtube = vi.spyOn(api, 'youtube').mockResolvedValue([]);
  const spotify = vi.spyOn(api, 'spotify').mockResolvedValue([]);
  const journal = new SearchJournal(':memory:');
  const summary = await propose(join(root, 'creditos'), api, journal);
  // Vários nomes ainda podem casar no Spotify, que lista todos os intérpretes da faixa.
  expect(youtube).not.toHaveBeenCalled();
  expect(spotify).toHaveBeenCalledTimes(1);
  expect(summary).toMatchObject({ youtube: { missing: 2 }, spotify: { missing: 2 } });
  journal.close();
});
it('spends the scarce YouTube budget first on songs that Spotify confirmed to exist', async () => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-batch-'));
  folders.push(root);
  await prepare(root, 'ordem', async () => [
    { ...song, title: 'Sem gravação' },
    { ...song, id: '00000000-0000-4000-8000-000000000002', title: 'Gravada' },
  ]);
  const api = new RecordingSearch({
    YOUTUBE_API_KEY: 'fake',
    SPOTIFY_CLIENT_ID: 'fake',
    SPOTIFY_CLIENT_SECRET: 'fake',
  });
  const youtube = vi.spyOn(api, 'youtube').mockResolvedValue([]);
  vi.spyOn(api, 'spotify').mockImplementation(async ({ title }) =>
    title === 'Gravada'
      ? [
          {
            name: 'Gravada',
            artists: [{ name: 'Azul' }],
            external_urls: {
              spotify: 'https://open.spotify.com/track/1234567890123456789012',
            },
          },
        ]
      : [],
  );
  const journal = new SearchJournal(':memory:', Date.now, 1);
  await propose(join(root, 'ordem'), api, journal);
  expect(youtube.mock.calls.map(([searched]) => searched.title)).toEqual(['Gravada']);
  const rows = decodeCsv(readFileSync(join(root, 'ordem', 'propostas.csv'), 'utf8'));
  expect(rows.map((r) => r.título)).toEqual(['Sem gravação', 'Gravada']);
  journal.close();
});
it('uses an already listed official channel instead of spending a search on the song', async () => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-batch-'));
  folders.push(root);
  await prepare(root, 'canal', async () => [
    song,
    { ...song, id: '00000000-0000-4000-8000-000000000002', title: 'Dois' },
    { ...song, id: '00000000-0000-4000-8000-000000000003', title: 'Três' },
  ]);
  const api = new RecordingSearch({ YOUTUBE_API_KEY: 'fake' });
  const search = vi.spyOn(api, 'youtube').mockResolvedValue([]);
  vi.spyOn(api, 'video').mockResolvedValue({ seconds: 200, available: true });
  const journal = new SearchJournal(':memory:');
  await journal.lookup('youtube-channel', { title: '', artist: 'azul' }, async () => [
    { id: 'UC1', title: 'Azul' },
  ]);
  await journal.lookup('youtube-uploads', { title: 'UC1', artist: '' }, async () => [
    { id: { videoId: 'abcDEF12_-3' }, snippet: { title: 'Teste', channelTitle: 'Azul' } },
  ]);
  await journal.lookup('youtube-profile', { title: 'UC1', artist: '' }, async () => [
    { subscribers: 5000, music: true },
  ]);
  const summary = await propose(join(root, 'canal'), api, journal);
  expect(summary.youtube.found).toBe(1);
  expect(search.mock.calls.map(([searched]) => searched.title)).not.toContain('Teste');
  journal.close();
});
it('asks Spotify first about recordings already confirmed on the official channel', async () => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-batch-'));
  folders.push(root);
  const titled = (n: number, title: string) => ({
    ...song,
    id: '00000000-0000-4000-8000-00000000000' + n,
    title,
  });
  await prepare(root, 'spotify', async () => [
    titled(1, 'Um'),
    titled(2, 'Dois'),
    titled(3, 'Três'),
  ]);
  const journal = new SearchJournal(':memory:');
  await journal.lookup('youtube-channel', { title: '', artist: 'azul' }, async () => [
    { id: 'UC1', title: 'Azul' },
  ]);
  await journal.lookup('youtube-uploads', { title: 'UC1', artist: '' }, async () => [
    { id: { videoId: 'abcDEF12_-3' }, snippet: { title: 'Três', channelTitle: 'Azul' } },
  ]);
  await journal.lookup('youtube-profile', { title: 'UC1', artist: '' }, async () => [
    { subscribers: 5000, music: true },
  ]);
  const api = new RecordingSearch({ SPOTIFY_CLIENT_ID: 'fake', SPOTIFY_CLIENT_SECRET: 'fake' });
  const spotify = vi.spyOn(api, 'spotify').mockResolvedValue([]);
  await propose(join(root, 'spotify'), api, journal);
  expect(spotify.mock.calls.map(([searched]) => searched.title)).toEqual(['Três', 'Um', 'Dois']);
  journal.close();
});
it('skips teasers, whole albums and blocked videos in favour of the next candidate', async () => {
  const root = mkdtempSync(join(tmpdir(), 'catalog-batch-'));
  folders.push(root);
  await prepare(root, 'duracao', async () => [song]);
  const upload = (videoId: string) => ({
    id: { videoId },
    snippet: { title: 'Teste', channelTitle: 'Azul' },
  });
  const api = new RecordingSearch({ YOUTUBE_API_KEY: 'fake' });
  vi.spyOn(api, 'youtube').mockResolvedValue(
    ['shortshort1', 'albumalbum1', 'blockedbr11', 'fullsong111'].map(upload),
  );
  const details = vi.spyOn(api, 'video').mockImplementation(async (id) => ({
    seconds: id === 'shortshort1' ? 38 : id === 'albumalbum1' ? 1642 : 200,
    available: id !== 'blockedbr11',
  }));
  const journal = new SearchJournal(':memory:');
  await propose(join(root, 'duracao'), api, journal);
  await propose(join(root, 'duracao'), api, journal);
  const [row] = decodeCsv(readFileSync(join(root, 'duracao', 'propostas.csv'), 'utf8'));
  expect(row?.youtube).toBe('https://www.youtube.com/watch?v=fullsong111');
  expect(details).toHaveBeenCalledTimes(4);
  journal.close();
});
