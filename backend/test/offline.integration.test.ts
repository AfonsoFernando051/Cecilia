import type { OfflineManifestDto, SetlistState } from '@missa/api-client';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

interface OfflinePackage {
  readonly manifest: OfflineManifestDto;
  readonly payloads: Record<string, string>;
}

let api: Harness;
const { account, ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const sha256 = (content: string) => createHash('sha256').update(content, 'utf8').digest('hex');

const download = (token: string, eventId: string) =>
  api.request(`/events/${eventId}/offline-manifest`, token);

async function downloaded(token: string, eventId: string): Promise<OfflinePackage> {
  const response = await download(token, eventId);
  expect(response.status).toBe(200);
  return (await response.json()) as OfflinePackage;
}

/** Evento com duas músicas publicadas no repertório, uma delas repetida. */
async function publishedEvent() {
  const context = await ministryWith('Músicos');
  const event = await createEvent(context.admin.token, context.ministry.id);
  const title = `Canção de Entrada ${randomUUID()}`;
  const first = await publishedSong(title);
  const second = await publishedSong();
  const items = [item(first, 'a', 'D'), item(second, 'b', 'F#m'), item(first, 'c', 'A')];
  expect((await save(context.admin.token, event.id, 1, items)).status).toBe(200);
  expect((await publish(context.admin.token, event.id)).status).toBe(200);
  return { ...context, event, first, second, title, items };
}

describe('offline package', () => {
  it('takes the notes of the melody along, to suggest a key without the network (BR54)', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const event = await createEvent(admin.token, ministry.id);
    const melody = { lowest: 57, highest: 74 };
    const known = await publishedSong(undefined, { melody });
    const unknown = await publishedSong();
    await save(admin.token, event.id, 1, [item(known, 'a', 'D'), item(unknown, 'b', 'G')]);
    await publish(admin.token, event.id);

    const { manifest } = await downloaded(admin.token, event.id);

    expect(manifest.items[0]?.melody).toEqual(melody);
    expect(manifest.items[1]).not.toHaveProperty('melody');
  });

  it('delivers the published revision with verifiable content (RF20)', async () => {
    const { guest, event, first, second, title, items } = await publishedEvent();

    const { manifest, payloads } = await downloaded(guest.token, event.id);

    expect(manifest).toMatchObject({ eventId: event.id, eventTitle: event.title, revision: 1 });
    expect(manifest.items.map((entry) => [entry.itemKey, entry.eventKey, entry.moment])).toEqual(
      items.map((entry) => [entry.itemKey, entry.eventKey, entry.moment]),
    );
    expect(manifest.items[0]).toMatchObject({
      songVersionId: first.versionId,
      songTitle: title,
      originalKey: 'G',
    });
    expect(Object.keys(payloads).sort()).toEqual([first.versionId, second.versionId].sort());
    for (const entry of manifest.items) {
      expect(entry.hash).toBe(sha256(payloads[entry.songVersionId] ?? ''));
    }
  });

  it('follows the publication, not the draft', async () => {
    const { admin, event, second } = await publishedEvent();
    await save(admin.token, event.id, 2, [item(second, 'z', 'E')]);

    expect((await downloaded(admin.token, event.id)).manifest.items).toHaveLength(3);
    const republished = (await (await publish(admin.token, event.id)).json()) as SetlistState;
    const after = await downloaded(admin.token, event.id);

    expect(republished.published?.number).toBe(2);
    expect(after.manifest.revision).toBe(2);
    expect(after.manifest.items.map((entry) => entry.itemKey)).toEqual(['z']);
  });

  it('never delivers content that was taken down (RF09, BR12)', async () => {
    const { guest, event, first, second } = await publishedEvent();
    await api.request(`/moderation/songs/${first.songId}/take-down`, first.judge.token, {
      body: { reason: 'Sem autorização' },
    });

    const { manifest, payloads } = await downloaded(guest.token, event.id);

    expect(manifest.items.map((entry) => entry.itemKey)).toEqual(['b']);
    expect(Object.keys(payloads)).toEqual([second.versionId]);
  });

  it('keeps the revision number and the other hashes when a song is taken down, so a device can tell a withdrawal from a new revision (BR12)', async () => {
    const { guest, event, first, second } = await publishedEvent();
    const before = (await (await download(guest.token, event.id)).json()) as OfflinePackage;
    await api.request(`/moderation/songs/${first.songId}/take-down`, first.judge.token, {
      body: { reason: 'Sem autorização' },
    });

    const after = (await (
      await api.request(`/events/${event.id}/offline-manifest?purpose=download`, guest.token)
    ).json()) as OfflinePackage;

    expect(after.manifest.revision).toBe(before.manifest.revision);
    const kept = before.manifest.items.filter((entry) => entry.songVersionId === second.versionId);
    expect(after.manifest.items).toEqual(kept);
  });

  it('answers 403, not a server error, to a removed member who asks to download again (BR12)', async () => {
    const { admin, guest, ministry, event, guestMemberId } = await publishedEvent();
    await api.request(`/ministries/${ministry.id}/members/${guestMemberId}`, admin.token, {
      method: 'PATCH',
      body: { status: 'revoked' },
    });

    const response = await api.request(
      `/events/${event.id}/offline-manifest?purpose=download`,
      guest.token,
    );

    expect(response.status).toBe(403);
  });

  it('refuses people outside the ministry, including removed members', async () => {
    const { admin, guest, ministry, event, guestMemberId } = await publishedEvent();
    const stranger = await account();
    expect((await download(stranger.token, event.id)).status).toBe(403);
    expect((await download(guest.token, event.id)).status).toBe(200);

    await api.request(`/ministries/${ministry.id}/members/${guestMemberId}`, admin.token, {
      method: 'PATCH',
      body: { status: 'revoked' },
    });

    expect((await download(guest.token, event.id)).status).toBe(403);
    expect((await api.request(`/events/${event.id}/offline-manifest`)).status).toBe(401);
    expect((await download(admin.token, randomUUID())).status).toBe(404);
  });

  it('has nothing to deliver before the first publication', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const event = await createEvent(admin.token, ministry.id);

    const response = await download(admin.token, event.id);

    expect(response.status).toBe(404);
    expect(await errorMessage(response)).toBe('not-published');
  });
});
