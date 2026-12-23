import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

const KEYS = {
  youtubeApiKey: 'yt-test-key',
  spotify: { clientId: 'sp-id', clientSecret: 'sp-secret' },
};
const ROUTE = '/admin/catalog/link-fill';

let api: Harness;
const { account } = ministryFixtures(() => api);
const realFetch = globalThis.fetch;
let gate: Promise<void> = Promise.resolve();
let externalCalls: string[] = [];

/** Responde só pelos dois serviços externos; o resto, inclusive a própria API, segue real. */
function externalServices(input: string | URL | Request, init?: RequestInit) {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const reply = async (body: unknown) => {
    externalCalls.push(url.hostname + url.pathname);
    await gate;
    return Response.json(body);
  };
  if (url.hostname === 'www.googleapis.com' && url.pathname.endsWith('/search')) {
    return reply({
      items: [
        {
          id: { videoId: 'abcDEF12_-3' },
          snippet: { title: 'Coral Azul - Canção Um', channelTitle: 'Coral Azul Oficial' },
        },
      ],
    });
  }
  if (url.hostname === 'www.googleapis.com' && url.pathname.endsWith('/videos')) {
    return reply({
      items: [{ contentDetails: { duration: 'PT3M' }, status: { privacyStatus: 'public' } }],
    });
  }
  if (url.hostname === 'accounts.spotify.com') {
    return reply({ access_token: 'token', expires_in: 3600 });
  }
  if (url.hostname === 'api.spotify.com') {
    return reply({
      tracks: {
        items: [
          {
            name: 'Canção Um',
            artists: [{ name: 'Coral Azul' }],
            external_urls: { spotify: 'https://open.spotify.com/track/1234567890123456789012' },
          },
        ],
      },
    });
  }
  return realFetch(input, init);
}

async function startWith(keys: Partial<typeof KEYS>) {
  api = await startHarness({ linkSearch: keys });
  vi.stubGlobal('fetch', externalServices);
}

async function administrator() {
  const found = await account();
  await api.database.query('UPDATE users SET is_admin = true WHERE id = $1', [found.userId]);
  return found;
}

const song = async (title: string, links: { youtube?: string } = {}) => {
  const { rows } = await api.database.query<{ id: string }>(
    `INSERT INTO songs (title, artist, status, search_text, youtube_url)
     VALUES ($1, 'Coral Azul', 'published', $1, $2) RETURNING id`,
    [title, links.youtube ?? null],
  );
  return rows[0]?.id as string;
};

interface Status {
  available: { youtube: boolean; spotify: boolean };
  request: null | {
    id: string;
    state: string;
    filled: { youtube: number; spotify: number };
    failed: number;
  };
  remaining: Record<string, { withoutLink: number; unsearched: number }>;
}
const status = async (token: string) => (await (await api.request(ROUTE, token)).json()) as Status;
const completed = (token: string) =>
  vi.waitFor(
    async () => {
      const current = await status(token);
      expect(current.request?.state).toBe('completed');
      return current;
    },
    { timeout: 10_000, interval: 50 },
  );

afterEach(async () => {
  vi.unstubAllGlobals();
  gate = Promise.resolve();
  externalCalls = [];
  await api?.stop();
});

describe('who can ask', () => {
  beforeEach(() => startWith(KEYS));

  it('answers 401 without a session, and 403 to people who are not administrators', async () => {
    expect((await api.request(ROUTE)).status).toBe(401);
    expect((await api.request(ROUTE, undefined, { method: 'POST' })).status).toBe(401);

    const member = await account();
    const moderator = await account();
    await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [
      moderator.userId,
    ]);
    for (const { token } of [member, moderator]) {
      expect((await api.request(ROUTE, token)).status).toBe(403);
      expect((await api.request(ROUTE, token, { method: 'POST' })).status).toBe(403);
    }
    expect(externalCalls).toEqual([]);
  });
});

describe('without the keys of the services', () => {
  beforeEach(() => startWith({}));

  it('reports both services unavailable and refuses to open a request', async () => {
    const { token } = await administrator();

    expect(await status(token)).toMatchObject({
      available: { youtube: false, spotify: false },
      request: null,
    });
    const refused = await api.request(ROUTE, token, { method: 'POST' });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ message: 'link-fill-unavailable' });
  });
});

describe('asking for the fill', () => {
  beforeEach(() => startWith(KEYS));

  it('fills the links of songs without them, signed by who asked, and finishes', async () => {
    const admin = await administrator();
    const empty = await song('Canção Um');
    const already = await song('Canção Dois', { youtube: 'https://youtu.be/zzzzzzzzzzz' });

    const asked = await api.request(ROUTE, admin.token, { method: 'POST' });
    expect(asked.status).toBe(202);
    const body = (await asked.json()) as Status;
    expect(body.request).toMatchObject({ state: 'open' });
    expect(JSON.stringify(body)).not.toContain(admin.userId);

    const done = await completed(admin.token);

    expect(done.request).toMatchObject({ filled: { youtube: 1, spotify: 1 }, failed: 0 });
    const { rows } = await api.database.query(
      'SELECT id, youtube_url, spotify_url FROM songs ORDER BY title',
    );
    expect(rows).toEqual([
      { id: already, youtube_url: 'https://youtu.be/zzzzzzzzzzz', spotify_url: null },
      {
        id: empty,
        youtube_url: 'https://www.youtube.com/watch?v=abcDEF12_-3',
        spotify_url: 'https://open.spotify.com/track/1234567890123456789012',
      },
    ]);
    const audit = await api.database.query(
      "SELECT actor_id, song_id FROM audit_events WHERE action = 'links-changed'",
    );
    expect(audit.rows).toEqual(
      expect.arrayContaining([{ actor_id: admin.userId, song_id: empty }]),
    );
    // A música que já tinha o link do YouTube não gastou busca lá.
    expect(
      externalCalls.filter((call) => call === 'www.googleapis.com/youtube/v3/search'),
    ).toHaveLength(1);
  });

  it('keeps one request open however many times it is asked', async () => {
    const admin = await administrator();
    await song('Canção Um');
    let release = () => {};
    gate = new Promise<void>((resolve) => (release = resolve));

    const first = (await (
      await api.request(ROUTE, admin.token, { method: 'POST' })
    ).json()) as Status;
    const again = (await (
      await api.request(ROUTE, admin.token, { method: 'POST' })
    ).json()) as Status;
    expect(again.request?.id).toBe(first.request?.id);
    expect(again.request?.state).toBe('open');
    release();
    await completed(admin.token);

    const next = (await (
      await api.request(ROUTE, admin.token, { method: 'POST' })
    ).json()) as Status;
    expect(next.request?.id).not.toBe(first.request?.id);
  });

  it('counts what is left for each service', async () => {
    const admin = await administrator();
    await song('Canção Um');
    await song('Canção Dois', { youtube: 'https://youtu.be/zzzzzzzzzzz' });

    expect(await status(admin.token)).toMatchObject({
      available: { youtube: true, spotify: true },
      remaining: {
        youtube: { withoutLink: 1, unsearched: 1 },
        spotify: { withoutLink: 2, unsearched: 2 },
      },
    });
  });
});
