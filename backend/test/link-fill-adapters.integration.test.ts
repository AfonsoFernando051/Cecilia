import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { LinkFillRequest } from '../src/catalog-links/application/ports';
import { PostgresLinkFillRequests } from '../src/catalog-links/infrastructure/postgres-link-fill-requests';
import { PostgresSearchJournal } from '../src/catalog-links/infrastructure/postgres-search-journal';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

let api: Harness;
let journal: PostgresSearchJournal;
let requests: PostgresLinkFillRequests;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
  journal = new PostgresSearchJournal(api.database);
  requests = new PostgresLinkFillRequests(api.database);
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

beforeEach(async () => {
  await api.database.query('DELETE FROM catalog_link_requests', []);
  await api.database.query('DELETE FROM songs', []);
});

const song = async (title: string) => {
  const { rows } = await api.database.query<{ id: string }>(
    "INSERT INTO songs (title, artist, status, search_text) VALUES ($1, 'Coral', 'published', $1) RETURNING id",
    [title],
  );
  return rows[0]?.id as string;
};

const video = { videoId: 'abcDEF12_-3', title: 'Coral - Canção', channelTitle: 'Coral' };
const at = (iso: string) => new Date(iso);

describe('PostgresSearchJournal', () => {
  it('stores each answer, empty ones included, and returns it for the songs asked', async () => {
    const [a, b, c] = [await song('A'), await song('B'), await song('C')] as [
      string,
      string,
      string,
    ];
    await journal.record('youtube', a, [video], at('2026-12-11T12:00:00Z'));
    await journal.record('youtube', b, [], at('2026-12-11T12:00:00Z'));
    await journal.record('spotify', c, [], at('2026-12-11T12:00:00Z'));

    const answers = await journal.answers('youtube', [a, b, c]);

    expect([...answers.keys()].sort()).toEqual([a, b].sort());
    expect(answers.get(a)).toEqual([video]);
    expect(answers.get(b)).toEqual([]);
    expect((await journal.answers('youtube', [])).size).toBe(0);
  });

  it('replaces the answer of a song searched again', async () => {
    const a = await song('A');
    await journal.record('youtube', a, [], at('2026-12-11T12:00:00Z'));
    await journal.record('youtube', a, [video], at('2026-12-12T12:00:00Z'));

    expect((await journal.answers('youtube', [a])).get(a)).toEqual([video]);
    expect(await journal.searchesSince('youtube', at('2026-12-12T00:00:00Z'))).toBe(1);
  });

  it('counts the searches of one service since an instant', async () => {
    const [a, b, c] = [await song('A'), await song('B'), await song('C')] as [
      string,
      string,
      string,
    ];
    await journal.record('youtube', a, [], at('2026-12-11T07:59:59Z'));
    await journal.record('youtube', b, [], at('2026-12-11T08:00:00Z'));
    await journal.record('spotify', c, [], at('2026-12-11T09:00:00Z'));

    expect(await journal.searchesSince('youtube', at('2026-12-11T08:00:00Z'))).toBe(1);
    expect(await journal.searchesSince('spotify', at('2026-12-11T08:00:00Z'))).toBe(1);
    expect(await journal.searchesSince('youtube', at('2026-12-11T00:00:00Z'))).toBe(2);
  });
});

describe('PostgresLinkFillRequests', () => {
  const newRequest = async (over: Partial<LinkFillRequest> = {}): Promise<LinkFillRequest> => ({
    id: randomUUID(),
    requestedBy: (await account()).userId,
    requestedAt: at('2026-12-11T12:00:00Z'),
    state: 'open',
    filled: { youtube: 0, spotify: 0 },
    failed: 0,
    pausedUntil: { youtube: null, spotify: null },
    completedAt: null,
    ...over,
  });

  it('has nothing before the first request', async () => {
    expect(await requests.open()).toBeNull();
    expect(await requests.latest()).toBeNull();
  });

  it('creates and reads back an open request', async () => {
    const created = await newRequest();
    await requests.create(created);

    expect(await requests.open()).toEqual(created);
    expect(await requests.latest()).toEqual(created);
  });

  it('keeps the request already open when another is created at the same time', async () => {
    const first = await newRequest();
    await requests.create(first);
    await requests.create(await newRequest());

    expect((await requests.open())?.id).toBe(first.id);
    const { rows } = await api.database.query('SELECT 1 FROM catalog_link_requests', []);
    expect(rows).toHaveLength(1);
  });

  it('saves progress, pauses and completion, and then lets a new request open', async () => {
    const request = await newRequest();
    await requests.create(request);

    request.filled = { youtube: 3, spotify: 1 };
    request.failed = 2;
    request.pausedUntil = { youtube: null, spotify: at('2026-12-11T13:00:00Z') };
    await requests.save(request);
    expect(await requests.open()).toEqual(request);

    request.state = 'completed';
    request.completedAt = at('2026-12-11T14:00:00Z');
    await requests.save(request);
    expect(await requests.open()).toBeNull();
    expect(await requests.latest()).toEqual(request);

    const next = await newRequest({ requestedAt: at('2026-12-12T12:00:00Z') });
    await requests.create(next);
    expect((await requests.latest())?.id).toBe(next.id);
  });
});
