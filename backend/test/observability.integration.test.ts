import type { Invitation } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { startHarness, type Harness } from './harness';
import { ministryFixtures, roleNamed } from './ministry-fixtures';

let api: Harness;
const { account, createMinistry, detail, invite, accept } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** O registro acontece quando a resposta termina, um pouco depois do cliente recebê-la. */
async function entriesFor(requestId: string) {
  await expect
    .poll(() => api.logs.filter((entry) => entry.requestId === requestId))
    .toHaveLength(1);
  return api.logs.filter((entry) => entry.requestId === requestId);
}

const idOf = (response: Response) => response.headers.get('x-request-id') ?? '';

describe('request ids', () => {
  it('answers every request with an id, keeping a well-formed one from the caller', async () => {
    const generated = await api.request('/health');
    const kept = await api.request('/health', undefined, {
      headers: { 'x-request-id': 'app-web.42_a' },
    });

    expect(idOf(generated)).toMatch(UUID);
    expect(idOf(kept)).toBe('app-web.42_a');
  });

  it('replaces ids that could forge or flood the log', async () => {
    for (const forged of ['x y', 'a'.repeat(65), '{"level":"info"}']) {
      const response = await api.request('/health', undefined, {
        headers: { 'x-request-id': forged },
      });

      expect(idOf(response)).toMatch(UUID);
    }
  });
});

describe('request logs', () => {
  it('records method, route pattern, status and duration once per request', async () => {
    const eventId = randomUUID();
    const healthy = await api.request('/health');
    const anonymous = await api.request(`/events/${eventId}`);
    const lost = await api.request(`/nao-existe/${eventId}`);

    const [alive] = await entriesFor(idOf(healthy));
    const [refused] = await entriesFor(idOf(anonymous));
    const [unknown] = await entriesFor(idOf(lost));

    expect(alive).toEqual({
      level: 'info',
      requestId: idOf(healthy),
      method: 'GET',
      route: '/api/v1/health',
      status: 200,
      durationMs: expect.any(Number),
    });
    expect(refused).toMatchObject({ route: '/api/v1/events/:eventId', status: 401 });
    expect(unknown).toMatchObject({ route: 'unmatched', status: 404 });
    expect(JSON.stringify([refused, unknown])).not.toContain(eventId);
  });

  it('never records tokens, e-mails, codes, content, search text or reasons', async () => {
    const author = await account();
    const marker = `segredo${randomUUID().replaceAll('-', '')}`;
    const ministry = await createMinistry(author.token);
    const roleId = roleNamed(await detail(author.token, ministry.id), 'Músicos');
    const issued = (await (
      await invite(author.token, ministry.id, roleId)
    ).json()) as Invitation & {
      code: string;
    };
    await accept((await account()).token, issued.code);
    await api.request('/songs/submissions', author.token, {
      body: {
        title: `Título ${marker}`,
        artist: 'Autor fictício',
        chordPro: `[G]Letra ${marker}`,
        originalKey: 'G',
        moments: [],
      },
    });
    await api.request(`/songs?query=${marker}`, author.token);
    await api.request(`/songs/${randomUUID()}/reports`, author.token, {
      body: { reason: marker },
    });
    const last = await api.request('/me', author.token);
    await entriesFor(idOf(last));

    const written = JSON.stringify(api.logs);

    expect(written).not.toContain(marker);
    expect(written).not.toContain(issued.code);
    expect(written).not.toContain(author.token);
    expect(written).not.toContain('@example.test');
  });

  it('marks server failures as errors', async () => {
    const { token } = await account();
    await api.database.query(
      'ALTER TABLE ministry_members ADD CONSTRAINT test_reject CHECK (false) NOT VALID',
    );
    try {
      const response = await api.request('/ministries', token, {
        body: { name: 'Coro', community: '' },
      });

      expect(response.status).toBe(500);
      const [entry] = await entriesFor(idOf(response));
      expect(entry).toMatchObject({ level: 'error', status: 500 });
    } finally {
      await api.database.query('ALTER TABLE ministry_members DROP CONSTRAINT test_reject');
    }
  });
});

describe('readiness', () => {
  it('is ready when the database answers', async () => {
    const response = await api.request('/health/ready');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('stays alive but not ready without a database', async () => {
    // Porta 9 (discard): nada escuta, então a conexão é recusada na hora.
    const offline = await createApp(
      {
        databaseUrl: 'postgresql://missa:missa@127.0.0.1:9/missa',
        authIssuer: api.issuer,
        authAudience: 'authenticated',
        jwksUrl: `${api.issuer}/.well-known/jwks.json`,
      },
      { logger: false, abortOnError: false },
    );
    await offline.listen(0, '127.0.0.1');
    const base = `${await offline.getUrl()}/api/v1`;
    try {
      expect((await fetch(`${base}/health`)).status).toBe(200);
      const ready = await fetch(`${base}/health/ready`);

      expect(ready.status).toBe(503);
      expect(await ready.json()).toEqual({ status: 'unavailable' });
    } finally {
      await offline.close();
    }
  });
});
