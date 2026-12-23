/** Toda música da biblioteca já vem com transposição, cópia offline e PDF (BR05, ADR-036). */
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { songs, users, events } = MOCK_IDS;
const pendingVersionId = `${songs.pending}-v1`;

let api: MockApiClient['client'];

beforeEach(async () => {
  const mock = createMockApiClient({
    latencyMs: 0,
    now: () => new Date('2026-11-30T12:00:00.000Z'),
  });
  api = mock.client;
  await mock.controls.signInAs(users.carla);
  await api.moderation.review(songs.pending, pendingVersionId, { kind: 'approve' });
  await mock.controls.signInAs(users.ana);
});

async function addPendingSong(eventKey: string) {
  const state = await api.setlists.get(events.nextSundayMass);
  const item = {
    itemKey: 'novo',
    songId: songs.pending,
    songVersionId: pendingVersionId,
    moment: 'entrance' as const,
    momentName: null,
    eventKey,
  };
  return api.setlists.saveDraft(
    events.nextSundayMass,
    { items: [...state.draft.items, item] },
    state.draftVersion,
  );
}

describe('a song approved into the library', () => {
  it('can be played in another key in a setlist', async () => {
    await expect(addPendingSong('A')).resolves.toMatchObject({ canEdit: true });
  });

  it('is part of the offline copy, valid for 7 days', async () => {
    await addPendingSong('G');
    await api.setlists.publish(events.nextSundayMass, 'chave-1');

    const { manifest } = await api.offline.manifest(events.nextSundayMass);

    expect(manifest.items.map((entry) => entry.songVersionId)).toContain(pendingVersionId);
    expect(manifest.validUntil).toBe('2026-12-07T12:00:00.000Z');
  });
});
