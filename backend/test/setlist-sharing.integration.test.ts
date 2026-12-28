import type { SetlistShareStatus, SharedSetlistDto } from '@missa/api-client';
import type { Ministry, MinistryEvent } from '@missa/domain';
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Database } from '../src/database/database';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, createMinistry, ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const sharePath = (eventId: string) => `/events/${eventId}/setlist/share`;
const status = (token: string, eventId: string) => api.request(sharePath(eventId), token);
const create = (token: string, eventId: string) =>
  api.request(sharePath(eventId), token, { method: 'POST' });
const stop = (token: string, eventId: string) =>
  api.request(sharePath(eventId), token, { method: 'DELETE' });
const open = (token: string | undefined, code: string) =>
  api.request(`/shared-setlists/${code}`, token);

async function codeOf(token: string, eventId: string): Promise<string> {
  const response = await create(token, eventId);
  expect(response.status).toBe(201);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return ((await response.json()) as { code: string }).code;
}

/** Evento com repertório publicado num ministério; `guest` toca, sem poder publicar. */
async function publishedEvent(capo = 0) {
  const context = await ministryWith('Músicos');
  const event = await createEvent(context.admin.token, context.ministry.id);
  const song = await publishedSong();
  expect(
    (await save(context.admin.token, event.id, 1, [{ ...item(song, 'a', 'D'), capo }])).status,
  ).toBe(200);
  expect((await publish(context.admin.token, event.id)).status).toBe(200);
  return { ...context, event, song };
}

describe('sharing a published repertoire by link (BR40, ADR-041)', () => {
  it('opens for an account of another ministry, without the place or the people', async () => {
    const { admin, ministry, event, song } = await publishedEvent(2);
    const stranger = await account();
    const code = await codeOf(admin.token, event.id);

    const response = await open(stranger.token, code);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const shared = (await response.json()) as SharedSetlistDto;
    expect(shared).toMatchObject({
      code,
      source: { name: ministry.name, personal: false },
      event: { title: event.title, type: event.type, startsAt: event.startsAt },
      revision: 1,
    });
    expect(shared.items).toEqual([
      expect.objectContaining({
        itemKey: 'a',
        songId: song.songId,
        songVersionId: song.versionId,
        eventKey: 'D',
        capo: 2,
      }),
    ]);
    const chordPro = shared.payloads[song.versionId] ?? '';
    expect(shared.items[0]?.hash).toBe(createHash('sha256').update(chordPro).digest('hex'));
    expect(JSON.stringify(shared)).not.toContain(event.location);
    expect(JSON.stringify(shared)).not.toContain(admin.userId);
    // O link abre o repertório, não o evento nem o ministério.
    expect((await api.request(`/events/${event.id}`, stranger.token)).status).toBe(403);
    expect((await api.request(`/events/${event.id}/setlist`, stranger.token)).status).toBe(403);
  });

  it('shares the repertoire from any date of an event on several dates (BR39)', async () => {
    const { admin, event, song } = await publishedEvent();
    const added = await api.request(`/events/${event.id}/dates`, admin.token, {
      body: { startsAt: '2027-01-03T13:00:00Z' },
    });
    expect(added.status).toBe(201);
    const second = (await added.json()) as MinistryEvent;
    const code = await codeOf(admin.token, second.id);

    const response = await open((await account()).token, code);

    expect(response.status).toBe(200);
    const shared = (await response.json()) as SharedSetlistDto;
    expect(shared.event.startsAt).toBe(second.startsAt);
    expect(shared.items.map((entry) => entry.songId)).toEqual([song.songId]);
  });

  it('keeps only the hash of the code and follows the latest publication', async () => {
    const { admin, event, song } = await publishedEvent();
    const code = await codeOf(admin.token, event.id);
    const stored = await api
      .get(Database)
      .query<{ code_hash: string }>('SELECT code_hash FROM setlist_shares WHERE event_id = $1', [
        event.id,
      ]);
    expect(stored.rows).toEqual([{ code_hash: createHash('sha256').update(code).digest('hex') }]);

    await save(admin.token, event.id, 2, [item(song, 'b', 'E')]);
    await publish(admin.token, event.id);

    const shared = (await (await open(admin.token, code)).json()) as SharedSetlistDto;
    expect(shared.revision).toBe(2);
    expect(shared.items.map((entry) => [entry.itemKey, entry.eventKey])).toEqual([['b', 'E']]);
  });

  it('lets only whoever publishes create or stop links, and keeps each link until stopped', async () => {
    const { admin, guest, event } = await publishedEvent();
    const stranger = await account();
    expect((await create(guest.token, event.id)).status).toBe(403);
    expect((await stop(guest.token, event.id)).status).toBe(403);
    expect((await status(stranger.token, event.id)).status).toBe(403);
    expect((await create(stranger.token, event.id)).status).toBe(403);

    const first = await codeOf(admin.token, event.id);
    const second = await codeOf(admin.token, event.id);
    expect(first).not.toBe(second);
    expect((await (await status(guest.token, event.id)).json()) as SetlistShareStatus).toEqual({
      canShare: false,
      activeLinks: 2,
      sharedSince: expect.any(String),
    });
    expect((await open(stranger.token, first)).status).toBe(200);

    expect((await stop(admin.token, event.id)).status).toBe(204);
    for (const code of [first, second]) {
      const response = await open(stranger.token, code);
      expect(response.status).toBe(404);
    }
    expect(
      ((await (await status(admin.token, event.id)).json()) as SetlistShareStatus).activeLinks,
    ).toBe(0);
  });

  it('asks for a publication and refuses a cancelled event', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const draftOnly = await createEvent(admin.token, ministry.id);
    const unpublished = await create(admin.token, draftOnly.id);
    expect(unpublished.status).toBe(409);
    expect(await unpublished.json()).toMatchObject({ message: 'not-published' });

    const { admin: owner, event } = await publishedEvent();
    const code = await codeOf(owner.token, event.id);
    expect(
      (await api.request(`/events/${event.id}/cancel`, owner.token, { method: 'POST' })).status,
    ).toBe(200);

    const cancelled = await create(owner.token, event.id);
    expect(cancelled.status).toBe(409);
    expect(await cancelled.json()).toMatchObject({ message: 'event-cancelled' });
    expect((await open(owner.token, code)).status).toBe(404);
  });

  it('stops the link when the event moves to another ministry', async () => {
    const { admin, event } = await publishedEvent();
    const code = await codeOf(admin.token, event.id);
    const destination: Ministry = await createMinistry(admin.token);
    const current = (await (
      await api.request(`/events/${event.id}`, admin.token)
    ).json()) as MinistryEvent;

    const moved = await api.request(`/events/${event.id}/transfer`, admin.token, {
      method: 'POST',
      body: { ministryId: destination.id },
      headers: { 'if-match': `"${current.version}"` },
    });
    expect(moved.status).toBe(200);

    expect((await open(admin.token, code)).status).toBe(404);
  });

  it('names a personal space by its owner', async () => {
    const person = await account();
    const space = (await (
      await api.request('/me/personal-space', person.token, { method: 'PUT' })
    ).json()) as Ministry;
    const event = await createEvent(person.token, space.id);
    const song = await publishedSong();
    await save(person.token, event.id, 1, [item(song, 'a', 'C')]);
    await publish(person.token, event.id);
    const code = await codeOf(person.token, event.id);
    const me = (await (await api.request('/me', person.token)).json()) as { displayName: string };

    const shared = (await (await open((await account()).token, code)).json()) as SharedSetlistDto;

    expect(shared.source).toEqual({ name: me.displayName, personal: true });
  });

  it('opens without an account, showing the same as to one, and only that route (DEM-120)', async () => {
    const { admin, event } = await publishedEvent();
    const code = await codeOf(admin.token, event.id);

    const response = await open(undefined, code);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual(await (await open(admin.token, code)).json());
    // Uma sessão vencida no aparelho não fecha o link.
    expect((await open('vencida', code)).status).toBe(200);
    for (const path of [
      `/events/${event.id}`,
      `/events/${event.id}/setlist`,
      sharePath(event.id),
    ]) {
      expect((await api.request(path)).status).toBe(401);
    }
    expect((await stop(admin.token, event.id)).status).toBe(204);
    expect((await open(undefined, code)).status).toBe(404);
  });

  it('does not tell a made-up code from a stopped one', async () => {
    const { admin } = await publishedEvent();

    const madeUp = await open(undefined, 'x'.repeat(32));
    expect(madeUp.status).toBe(404);
    expect(await madeUp.json()).toMatchObject({ message: 'share-not-found' });
    expect((await open(admin.token, 'not a code')).status).toBe(404);
  });
});
