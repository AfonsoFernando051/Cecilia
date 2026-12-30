import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, MOCK_IDS, type MockApiClient } from './index';

const { events, songs, users } = MOCK_IDS;
let mock: MockApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-12-05T12:00:00Z') });
  await mock.controls.signInAs(users.ana);
});

async function publishNote() {
  const { setlists } = mock.client;
  const { draft, draftVersion } = await setlists.get(events.sundayMass);
  const items = draft.items.map((item, index) =>
    index === 0
      ? { ...item, notes: [{ audience: 'guitar' as const, text: 'entra só no refrão' }] }
      : item,
  );
  await setlists.saveDraft(events.sundayMass, { items }, draftVersion);
  await setlists.publish(events.sundayMass, 'com-anotacao');
}

describe('team and personal notes in the simulated server (BR70, BR71)', () => {
  it('takes the team notes to the published copy, with what the person does', async () => {
    await publishNote();
    await mock.controls.signInAs(users.bruno);

    const { manifest } = await mock.client.offline.manifest(events.sundayMass);

    expect(manifest.items[0]?.notes).toEqual([{ audience: 'guitar', text: 'entra só no refrão' }]);
    expect(manifest.ownFunctions).toEqual(['guitar']);
  });

  it('never shows the team notes behind a share link', async () => {
    await publishNote();
    const { code } = await mock.client.sharing.create(events.sundayMass);

    const shared = await mock.client.sharing.open(code);

    expect(JSON.stringify(shared)).not.toContain('refrão');
  });

  it('keeps a personal note to its author, also in the copy to read offline', async () => {
    const { songNotes, offline } = mock.client;
    await songNotes.save(songs.morningLight, ' nota longa ');
    const own = await offline.manifest(events.sundayMass);
    await mock.controls.signInAs(users.bruno);
    const other = await offline.manifest(events.sundayMass);

    expect(own.manifest.items[0]?.personalNote).toBe('nota longa');
    expect(other.manifest.items[0]).not.toHaveProperty('personalNote');
    expect(await songNotes.list()).toEqual([]);
  });

  it('refuses an empty note and removes one', async () => {
    const { songNotes } = mock.client;
    await expect(songNotes.save(songs.morningLight, ' ')).rejects.toMatchObject({
      kind: 'validation',
    });
    await songNotes.save(songs.morningLight, 'x');
    await songNotes.remove(songs.morningLight);

    expect(await songNotes.list()).toEqual([]);
  });
});
