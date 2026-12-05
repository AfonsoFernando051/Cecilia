import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiError } from '../errors';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { songs, users, events } = MOCK_IDS;
const proposal = { chordPro: '{title: Luz da Manhã}\n[G]Nova letra fictícia', originalKey: 'A' };

async function expectApiError(promise: Promise<unknown>, kind: ApiError['kind']) {
  await expect(promise).rejects.toMatchObject({ kind });
}

let mock: MockApiClient;
let api: ApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-11-30T12:00:00.000Z') });
  api = mock.client;
  await mock.controls.signInAs(users.ana);
});

describe('song details', () => {
  it('tells the author of a published song that a new version may be proposed', async () => {
    const detail = await api.songs.get(songs.morningLight);

    expect(detail.canPropose).toBe(true);
    expect(detail.proposed).toBeNull();
  });

  it('does not offer the proposal to anyone else', async () => {
    await mock.controls.signInAs(users.bruno);

    expect((await api.songs.get(songs.morningLight)).canPropose).toBe(false);
  });
});

describe('proposeVersion', () => {
  it('records a pending version after the last one and keeps the published one in use', async () => {
    const created = await api.songs.proposeVersion(songs.morningLight, proposal);

    expect(created).toMatchObject({
      revision: 3,
      status: 'pending',
      originalKey: 'A',
      songId: songs.morningLight,
    });
    const detail = await api.songs.get(songs.morningLight);
    expect(detail.proposed?.id).toBe(created.id);
    expect(detail.latest.revision).toBe(2);
    expect(detail.versions).toHaveLength(2);
    expect(detail.canPropose).toBe(false);
  });

  it('hides the proposal from other users and from the catalog search', async () => {
    const created = await api.songs.proposeVersion(songs.morningLight, proposal);

    await mock.controls.signInAs(users.bruno);
    const detail = await api.songs.get(songs.morningLight);
    expect(detail.proposed).toBeNull();
    expect(detail.latest.revision).toBe(2);
    await expectApiError(api.songs.getVersion(songs.morningLight, created.id), 'not_found');
  });

  it('shows the proposal to moderators', async () => {
    await api.songs.proposeVersion(songs.morningLight, proposal);

    await mock.controls.signInAs(users.carla);

    expect((await api.songs.get(songs.morningLight)).proposed?.revision).toBe(3);
  });

  it('lets the author read the proposed version by id', async () => {
    const created = await api.songs.proposeVersion(songs.morningLight, proposal);

    expect((await api.songs.getVersion(songs.morningLight, created.id)).status).toBe('pending');
  });

  it('accepts only one proposal at a time', async () => {
    await api.songs.proposeVersion(songs.morningLight, proposal);

    await expectApiError(api.songs.proposeVersion(songs.morningLight, proposal), 'conflict');
  });

  it('refuses anyone who did not submit the song', async () => {
    await mock.controls.signInAs(users.bruno);

    await expectApiError(api.songs.proposeVersion(songs.morningLight, proposal), 'forbidden');
  });

  it('refuses songs that are not published yet', async () => {
    await expectApiError(api.songs.proposeVersion(songs.pending, proposal), 'conflict');
  });

  it('reports songs the user cannot see as not found', async () => {
    await mock.controls.signInAs(users.bruno);

    await expectApiError(api.songs.proposeVersion(songs.pending, proposal), 'not_found');
    await expectApiError(api.songs.proposeVersion('nope', proposal), 'not_found');
  });

  it('validates the chord sheet', async () => {
    await expectApiError(
      api.songs.proposeVersion(songs.morningLight, { ...proposal, chordPro: '  ' }),
      'validation',
    );
  });

  it('refuses moderators who are not the author', async () => {
    await mock.controls.signInAs(users.carla);

    await expectApiError(api.songs.proposeVersion(songs.morningLight, proposal), 'forbidden');
  });
});

describe('pending versions and setlists', () => {
  it('refuses to put a pending version in a setlist draft', async () => {
    const created = await api.songs.proposeVersion(songs.morningLight, proposal);
    const state = await api.setlists.get(events.rehearsal);

    await expectApiError(
      api.setlists.saveDraft(
        events.rehearsal,
        {
          items: [
            {
              itemKey: 'item-1',
              songId: songs.morningLight,
              songVersionId: created.id,
              moment: null,
              eventKey: 'A',
            },
          ],
        },
        state.draftVersion,
      ),
      'validation',
    );
  });
});
