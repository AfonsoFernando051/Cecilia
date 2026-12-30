/** Anotações por música: as da equipe (BR70) e as particulares (BR71), da rota ao banco. */
import type { OfflineManifestDto, SetlistState } from '@missa/api-client';
import type { SongNote } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SongNotes } from '../src/song-notes';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const bass = { audience: 'bass', text: 'entra só no refrão' };
const manifestOf = async (token: string, eventId: string) =>
  (
    (await (await api.request(`/events/${eventId}/offline-manifest`, token)).json()) as {
      manifest: OfflineManifestDto;
    }
  ).manifest;
const stateOf = async (response: Response) => {
  expect(response.status).toBe(200);
  return (await response.json()) as SetlistState;
};

async function draftedEvent() {
  const context = await ministryWith('Músicos');
  const event = await createEvent(context.admin.token, context.ministry.id);
  const song = await publishedSong();
  return { ...context, event, song };
}

describe('team notes (BR70)', () => {
  it('reach the team only with the publication, and stay out of the share link', async () => {
    const { admin, guest, event, song } = await draftedEvent();
    const noted = { ...item(song, 'a'), notes: [bass] };
    const saved = await stateOf(await save(admin.token, event.id, 1, [noted]));
    expect(saved.draft.items[0]?.notes).toEqual([bass]);

    const before = await api.request(`/events/${event.id}/setlist`, guest.token);
    expect(await before.text()).not.toContain('refrão');
    await stateOf(await publish(admin.token, event.id));

    const after = await stateOf(await api.request(`/events/${event.id}/setlist`, guest.token));
    expect(after.published?.items[0]?.notes).toEqual([bass]);
    expect((await manifestOf(guest.token, event.id)).items[0]?.notes).toEqual([bass]);
    const link = await api.request(`/events/${event.id}/setlist/share`, admin.token, {
      method: 'POST',
    });
    const { code } = (await link.json()) as { code: string };
    const shared = await api.request(`/shared-setlists/${code}`);
    expect(shared.status).toBe(200);
    expect(await shared.text()).not.toContain('refrão');
  });

  it('survive a save from an app that does not know them, and leave when sent empty', async () => {
    const { admin, event, song } = await draftedEvent();
    await save(admin.token, event.id, 1, [{ ...item(song, 'a'), notes: [bass] }]);

    const old = await stateOf(await save(admin.token, event.id, 2, [item(song, 'a', 'D')]));
    expect(old.draft.items[0]).toMatchObject({ eventKey: 'D', notes: [bass] });

    const cleared = await stateOf(
      await save(admin.token, event.id, 3, [{ ...item(song, 'a'), notes: [] }]),
    );
    expect(cleared.draft.items[0]).not.toHaveProperty('notes');
  });

  it('refuses a long text, an unknown function and two notes for the same one', async () => {
    const { admin, event, song } = await draftedEvent();
    const invalid = [
      [{ audience: 'bass', text: 'a'.repeat(201) }],
      [{ audience: 'theremin', text: 'x' }],
      [bass, { ...bass, text: 'outra' }],
    ];

    for (const notes of invalid) {
      const response = await save(admin.token, event.id, 1, [{ ...item(song, 'a'), notes }]);
      expect(response.status).toBe(400);
    }
  });

  it('come with what the person does on any date, unless they said they cannot go', async () => {
    const { admin, guest, event, song } = await draftedEvent();
    await save(admin.token, event.id, 1, [item(song, 'a')]);
    await publish(admin.token, event.id);
    const added = await api.request(`/events/${event.id}/dates`, admin.token, {
      body: { startsAt: '2027-01-11T13:00:00Z' },
    });
    expect(added.status).toBe(201);
    const other = (await added.json()) as { id: string };
    await api.request(`/events/${other.id}/roster/${guest.userId}`, admin.token, {
      method: 'PUT',
      body: { functions: ['bass'], customFunctions: [] },
    });

    expect((await manifestOf(guest.token, event.id)).ownFunctions).toEqual(['bass']);
    expect(await manifestOf(admin.token, event.id)).not.toHaveProperty('ownFunctions');
    await api.request(`/events/${other.id}/roster-answer`, guest.token, {
      method: 'PUT',
      body: { answer: 'not_going' },
    });
    expect(await manifestOf(guest.token, event.id)).not.toHaveProperty('ownFunctions');
  });
});

describe('personal notes (BR71)', () => {
  const list = async (token: string) => {
    const response = await api.request('/me/song-notes', token);
    expect(response.headers.get('cache-control')).toBe('no-store');
    return (await response.json()) as SongNote[];
  };
  const write = (token: string, songId: string, text: string) =>
    api.request(`/me/song-notes/${songId}`, token, { method: 'PUT', body: { text } });

  it('belong to who wrote them, also in the copy of the setlist', async () => {
    const { admin, guest, event, song } = await draftedEvent();
    await save(admin.token, event.id, 1, [item(song, 'a')]);
    await publish(admin.token, event.id);

    expect((await write(guest.token, song.songId, 'primeira')).status).toBe(200);
    expect((await write(guest.token, song.songId, ' nota longa ')).status).toBe(200);

    expect(await list(guest.token)).toEqual([{ songId: song.songId, text: 'nota longa' }]);
    expect(await list(admin.token)).toEqual([]);
    expect((await manifestOf(guest.token, event.id)).items[0]?.personalNote).toBe('nota longa');
    expect((await manifestOf(admin.token, event.id)).items[0]).not.toHaveProperty('personalNote');
    expect(JSON.stringify(api.logs)).not.toContain('nota longa');
  });

  it('are removed by the person and with the account', async () => {
    const song = await publishedSong();
    const person = await account();
    await write(person.token, song.songId, 'x');
    const removed = await api.request(`/me/song-notes/${song.songId}`, person.token, {
      method: 'DELETE',
    });
    expect(removed.status).toBe(204);
    expect(await list(person.token)).toEqual([]);

    await write(person.token, song.songId, 'y');
    await api.get(SongNotes).eraseOf(person.userId);
    expect(await list(person.token)).toEqual([]);
  });

  it('need an account, a text and a song of the Library', async () => {
    const song = await publishedSong();
    const person = await account();

    expect((await api.request('/me/song-notes')).status).toBe(401);
    expect((await write(person.token, song.songId, '   ')).status).toBe(400);
    expect((await write(person.token, song.songId, 'a'.repeat(501))).status).toBe(400);
    expect((await write(person.token, randomUUID(), 'x')).status).toBe(404);
  });
});
