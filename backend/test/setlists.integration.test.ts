import type { SetlistState, SongDetail } from '@missa/api-client';
import type { CatalogSong, MinistryEvent, SetlistItem } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures, roleNamed } from './ministry-fixtures';

let api: Harness;
const { account, ministryWith } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

async function moderator() {
  const found = await account();
  await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [found.userId]);
  return found;
}

const submitSong = async (token: string) => {
  const response = await api.request('/songs/submissions', token, {
    body: {
      title: `Canção ${randomUUID()}`,
      artist: 'Autor fictício',
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: ['entrance'],
    },
  });
  return (await response.json()) as CatalogSong;
};

const versionOf = async (token: string, songId: string) =>
  ((await (await api.request(`/songs/${songId}`, token)).json()) as SongDetail).latest;

/** Música publicada pela API: envio e aprovação. */
async function publishedSong() {
  const judge = await moderator();
  const song = await submitSong(judge.token);
  const version = await versionOf(judge.token, song.id);
  const response = await api.request(
    `/moderation/submissions/${version.id}/decision`,
    judge.token,
    {
      body: { kind: 'approve', evidence: 'Autorização fictícia', coversUse: true },
    },
  );
  expect(response.status).toBe(204);
  return { judge, songId: song.id, versionId: version.id };
}

const item = (
  song: { songId: string; versionId: string },
  itemKey: string,
  eventKey = 'G',
): SetlistItem => ({
  itemKey,
  songId: song.songId,
  songVersionId: song.versionId,
  moment: 'entrance',
  eventKey,
});

const createEvent = async (token: string, ministryId: string) =>
  (await (
    await api.request(`/ministries/${ministryId}/events`, token, {
      body: {
        type: 'mass',
        title: 'Missa de teste',
        startsAt: '2027-01-10T13:00:00Z',
        timezone: 'America/Sao_Paulo',
        location: 'Igreja (fictícia)',
      },
    })
  ).json()) as MinistryEvent;

/** Coordenação, um músico, um evento e uma música publicada. */
async function setup() {
  const context = await ministryWith('Músicos');
  const event = await createEvent(context.admin.token, context.ministry.id);
  const song = await publishedSong();
  return { ...context, event, song };
}

const read = async (token: string, eventId: string) => {
  const response = await api.request(`/events/${eventId}/setlist`, token);
  expect(response.status).toBe(200);
  return (await response.json()) as SetlistState;
};

const save = (token: string, eventId: string, version: number | undefined, items: unknown[]) =>
  api.request(`/events/${eventId}/setlist/draft`, token, {
    method: 'PUT',
    body: { items },
    ...(version === undefined ? {} : { headers: { 'if-match': `"${version}"` } }),
  });

const publish = (token: string, eventId: string, key: string | undefined = randomUUID()) =>
  api.request(`/events/${eventId}/setlist/publish`, token, {
    method: 'POST',
    ...(key === undefined ? {} : { headers: { 'idempotency-key': key } }),
  });

/** Atrasa a gravação só durante `work`, para os pedidos se sobreporem sempre. */
async function whileSlow(table: string, event: 'INSERT', work: () => Promise<void>) {
  await api.database.query(
    `CREATE FUNCTION slow_write() RETURNS trigger LANGUAGE plpgsql
     AS 'BEGIN PERFORM pg_sleep(0.2); RETURN NEW; END'`,
  );
  await api.database.query(
    `CREATE TRIGGER slow_write BEFORE ${event} ON ${table}
     FOR EACH ROW EXECUTE FUNCTION slow_write()`,
  );
  try {
    await work();
  } finally {
    await api.database.query(`DROP TRIGGER slow_write ON ${table}`);
    await api.database.query('DROP FUNCTION slow_write');
  }
}

describe('reading a setlist', () => {
  it('starts empty, with what each member may do', async () => {
    const { admin, guest, event } = await setup();

    const response = await api.request(`/events/${event.id}/setlist`, admin.token);

    expect(response.headers.get('etag')).toBe('"1"');
    expect(await response.json()).toEqual({
      eventId: event.id,
      draft: { items: [] },
      draftVersion: 1,
      published: null,
      canEdit: true,
      canPublish: true,
    });
    expect(await read(guest.token, event.id)).toMatchObject({ canEdit: false, canPublish: false });
  });

  it('refuses people outside the ministry and unknown events', async () => {
    const { admin, event } = await setup();
    const stranger = await account();

    expect((await api.request(`/events/${event.id}/setlist`, stranger.token)).status).toBe(403);
    expect((await save(stranger.token, event.id, 1, [])).status).toBe(403);
    expect((await publish(stranger.token, event.id)).status).toBe(403);
    expect((await api.request(`/events/${randomUUID()}/setlist`, admin.token)).status).toBe(404);
    expect((await api.request(`/events/${event.id}/setlist`)).status).toBe(401);
  });
});

describe('editing the draft', () => {
  it('keeps order, repetitions and the key of each item', async () => {
    const { admin, event, song } = await setup();
    const other = await publishedSong();
    const items = [item(song, 'a', 'G'), item(other, 'b', 'F#m'), item(song, 'c', 'A')];

    const response = await save(admin.token, event.id, 1, items);

    expect(response.status).toBe(200);
    expect(response.headers.get('etag')).toBe('"2"');
    expect((await read(admin.token, event.id)).draft.items).toEqual(items);
    const reordered = [items[2], items[0]];
    expect((await save(admin.token, event.id, 2, reordered)).status).toBe(200);
    expect((await read(admin.token, event.id)).draft.items).toEqual(reordered);
  });

  it('keeps the key of one event apart from another (RF15)', async () => {
    const { admin, ministry, event, song } = await setup();
    const another = await createEvent(admin.token, ministry.id);
    await save(admin.token, event.id, 1, [item(song, 'a', 'D')]);

    await save(admin.token, another.id, 1, [item(song, 'a', 'E')]);

    expect((await read(admin.token, event.id)).draft.items[0]?.eventKey).toBe('D');
  });

  it('requires If-Match and refuses an outdated draft', async () => {
    const { admin, event, song } = await setup();

    expect((await save(admin.token, event.id, undefined, [])).status).toBe(428);
    expect((await save(admin.token, event.id, 1, [item(song, 'a')])).status).toBe(200);
    const stale = await save(admin.token, event.id, 1, []);

    expect(stale.status).toBe(412);
    expect(await errorMessage(stale)).toBe('stale-draft');
    expect((await read(admin.token, event.id)).draft.items).toHaveLength(1);
  });

  it('applies only one of simultaneous saves of the same version', async () => {
    const { admin, event, song } = await setup();
    // O repertório já existe: a disputa é só pela versão do rascunho.
    expect((await save(admin.token, event.id, 1, [])).status).toBe(200);

    await whileSlow('setlist_draft_items', 'INSERT', async () => {
      const responses = await Promise.all(
        ['A', 'B', 'C'].map((key) => save(admin.token, event.id, 2, [item(song, 'a', key)])),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([200, 412, 412]);
    });
    expect((await read(admin.token, event.id)).draftVersion).toBe(3);
  });

  it('lets editors without publish permission save, and musicians do neither', async () => {
    const { admin, guest, ministry, found, event, song } = await setup();
    expect((await save(guest.token, event.id, 1, [item(song, 'a')])).status).toBe(403);
    expect((await publish(guest.token, event.id)).status).toBe(403);

    await api.request(
      `/ministries/${ministry.id}/roles/${roleNamed(found, 'Músicos')}/capabilities`,
      admin.token,
      { method: 'PUT', body: { capabilities: ['manage_setlists'] } },
    );

    expect((await save(guest.token, event.id, 1, [item(song, 'a')])).status).toBe(200);
    expect((await publish(guest.token, event.id)).status).toBe(403);
    expect(await read(guest.token, event.id)).toMatchObject({ canEdit: true, canPublish: false });
  });

  it('refuses invalid items', async () => {
    const { admin, event, song } = await setup();
    const other = await publishedSong();
    const mine = await submitSong(admin.token);
    const pending = { songId: mine.id, versionId: (await versionOf(admin.token, mine.id)).id };
    const invalid = [
      [item(pending, 'a')],
      [item({ songId: song.songId, versionId: other.versionId }, 'a')],
      [item({ songId: song.songId, versionId: randomUUID() }, 'a')],
      [item(song, 'a'), item(other, 'a')],
      [item(song, 'a', 'H')],
      [{ ...item(song, 'a'), moment: 'recreio' }],
      [{ ...item(song, 'a'), itemKey: '' }],
      [{ ...item(song, 'a'), position: 3 }],
      Array.from({ length: 101 }, (_, index) => item(song, `k${index}`)),
    ];

    for (const items of invalid) {
      expect((await save(admin.token, event.id, 1, items)).status).toBe(400);
    }
    expect((await read(admin.token, event.id)).draftVersion).toBe(1);
  });

  it('keeps an item whose song was taken down, but does not add it again', async () => {
    const { admin, event, song } = await setup();
    await save(admin.token, event.id, 1, [item(song, 'a')]);
    await api.request(`/moderation/songs/${song.songId}/take-down`, song.judge.token, {
      body: { reason: 'Sem autorização' },
    });

    expect((await save(admin.token, event.id, 2, [item(song, 'a', 'A')])).status).toBe(200);
    const added = await save(admin.token, event.id, 3, [item(song, 'a'), item(song, 'b')]);

    expect(added.status).toBe(400);
    expect(await errorMessage(added)).toBe('unpublished-version');
  });
});

describe('publishing', () => {
  it('creates immutable revisions that musicians see without the draft', async () => {
    const { admin, guest, event, song } = await setup();
    await save(admin.token, event.id, 1, [item(song, 'a', 'D')]);

    const first = (await (await publish(admin.token, event.id)).json()) as SetlistState;
    await save(admin.token, event.id, 2, [item(song, 'a', 'E')]);

    expect(first.published).toMatchObject({
      number: 1,
      publishedBy: admin.userId,
      items: [item(song, 'a', 'D')],
    });
    const seen = await read(guest.token, event.id);
    expect(seen.draft.items).toEqual([]);
    expect(seen.published).toEqual(first.published);
    const second = (await (await publish(admin.token, event.id)).json()) as SetlistState;
    expect(second.published?.number).toBe(2);
    const stored = await api.database.query(
      `SELECT revision.number, entry.event_key FROM setlist_revisions revision
       JOIN setlist_revision_items entry ON entry.revision_id = revision.id
       WHERE revision.event_id = $1 ORDER BY revision.number`,
      [event.id],
    );
    expect(stored.rows).toEqual([
      { number: 1, event_key: 'D' },
      { number: 2, event_key: 'E' },
    ]);
  });

  it('publishes once for the same idempotency key', async () => {
    const { admin, event, song } = await setup();
    await save(admin.token, event.id, 1, [item(song, 'a')]);
    const key = randomUUID();

    await whileSlow('setlist_revisions', 'INSERT', async () => {
      const responses = await Promise.all(
        Array.from({ length: 3 }, () => publish(admin.token, event.id, key)),
      );

      expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    });
    expect((await read(admin.token, event.id)).published?.number).toBe(1);
  });

  it('numbers simultaneous publications one after the other', async () => {
    const { admin, event, song } = await setup();
    await save(admin.token, event.id, 1, [item(song, 'a')]);

    await whileSlow('setlist_revisions', 'INSERT', async () => {
      const responses = await Promise.all([
        publish(admin.token, event.id),
        publish(admin.token, event.id),
      ]);

      expect(responses.map((response) => response.status)).toEqual([200, 200]);
    });
    expect((await read(admin.token, event.id)).published?.number).toBe(2);
  });

  it('requires an idempotency key and something to publish', async () => {
    const { admin, event } = await setup();

    expect((await publish(admin.token, event.id, undefined)).status).toBe(400);
    expect((await publish(admin.token, event.id, 'x'.repeat(101))).status).toBe(400);
    const empty = await publish(admin.token, event.id);

    expect(empty.status).toBe(400);
    expect(await errorMessage(empty)).toBe('empty-setlist');
  });
});
