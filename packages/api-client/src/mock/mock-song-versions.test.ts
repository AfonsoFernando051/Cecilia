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

  it('keeps the proposed links on the version and leaves the song as it was', async () => {
    const before = (await api.songs.get(songs.morningLight)).song.links;
    const links = { youtube: 'https://youtu.be/abcDEF12_-3', spotify: null };

    const created = await api.songs.proposeVersion(songs.morningLight, { ...proposal, links });

    expect(created.proposedLinks).toEqual(links);
    expect((await api.songs.get(songs.morningLight)).song.links).toEqual(before);
  });

  it('keeps the proposed tags on the version and leaves the song as it was (BR21)', async () => {
    const before = (await api.songs.get(songs.morningLight)).song.tags;
    const tags = { moments: ['communion', 'entrance'], seasons: [], themes: ['mass'] } as const;

    const created = await api.songs.proposeVersion(songs.morningLight, { ...proposal, tags });

    expect(created.proposedTags).toEqual({
      moments: ['entrance', 'communion'],
      seasons: [],
      themes: ['mass'],
      genres: [],
    });
    expect((await api.songs.get(songs.morningLight)).song.tags).toEqual(before);
  });

  it('proposes no tags when they are the ones the song has', async () => {
    const { moments, seasons, themes } = (await api.songs.get(songs.morningLight)).song.tags;

    const created = await api.songs.proposeVersion(songs.morningLight, {
      ...proposal,
      tags: { moments, seasons, themes },
    });

    expect(created).not.toHaveProperty('proposedTags');
  });

  it('refuses a proposed link that is not of its service', async () => {
    await expectApiError(
      api.songs.proposeVersion(songs.morningLight, {
        ...proposal,
        links: { youtube: 'https://example.com/video' },
      }),
      'validation',
    );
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

  it('lets the moderation propose a version of a song someone else sent (BR06)', async () => {
    await mock.controls.signInAs(users.carla);
    expect((await api.songs.get(songs.morningLight)).canPropose).toBe(true);

    const created = await api.songs.proposeVersion(songs.morningLight, proposal);

    expect(created.status).toBe('pending');
    await mock.controls.signInAs(users.ana);
    expect((await api.songs.get(songs.morningLight)).proposed?.id).toBe(created.id);
  });

  it('leaves a song without an author to the moderation', async () => {
    expect((await api.songs.get(songs.guitarCircle)).canPropose).toBe(false);
    await expectApiError(api.songs.proposeVersion(songs.guitarCircle, proposal), 'forbidden');

    await mock.controls.signInAs(users.carla);

    expect((await api.songs.get(songs.guitarCircle)).canPropose).toBe(true);
    await expect(api.songs.proposeVersion(songs.guitarCircle, proposal)).resolves.toMatchObject({
      status: 'pending',
    });
  });
});

describe('catalog versions in setlist drafts', () => {
  it.each([
    { songId: songs.morningLight, songVersionId: 'unknown' },
    { songId: songs.reported, songVersionId: `${songs.morningLight}-v1` },
  ])('refuses a version outside the given song: $songVersionId', async (reference) => {
    const state = await api.setlists.get(events.rehearsal);
    const item = { ...reference, itemKey: 'new', moment: null, momentName: null, eventKey: 'G' };

    await expect(
      api.setlists.saveDraft(events.rehearsal, { items: [item] }, state.draftVersion),
    ).rejects.toMatchObject({ kind: 'validation', message: 'unknown-version' });
    expect(await api.setlists.get(events.rehearsal)).toEqual(state);
  });

  it('retains an existing item after take-down but refuses another occurrence', async () => {
    const state = await api.setlists.get(events.rehearsal);
    const version = (await api.songs.get(songs.reported)).latest;
    const existing = {
      itemKey: 'existing',
      songId: songs.reported,
      songVersionId: version.id,
      eventKey: version.originalKey,
      moment: null,
      momentName: null,
    };
    const saved = await api.setlists.saveDraft(
      events.rehearsal,
      { items: [existing] },
      state.draftVersion,
    );
    await mock.controls.signInAs(users.carla);
    await api.moderation.takeDown(songs.reported, 'Retirada de teste');
    await mock.controls.signInAs(users.ana);
    const kept = await api.setlists.saveDraft(events.rehearsal, saved.draft, saved.draftVersion);

    await expect(
      api.setlists.saveDraft(
        events.rehearsal,
        {
          items: [existing, { ...existing, itemKey: 'new' }],
        },
        kept.draftVersion,
      ),
    ).rejects.toMatchObject({ kind: 'validation', message: 'unpublished-version' });
    expect(await api.setlists.get(events.rehearsal)).toEqual(kept);
  });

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
              momentName: null,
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
