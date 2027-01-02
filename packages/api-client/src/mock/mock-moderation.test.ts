import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiError } from '../errors';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { songs, users } = MOCK_IDS;
const proposal = { chordPro: '[G]Proposta fictícia', originalKey: 'G' };
const approve = { kind: 'approve' } as const;
const reject = { kind: 'reject', reason: 'Falta a autorização' } as const;
const pendingVersionId = `${songs.pending}-v1`;

async function expectApiError(promise: Promise<unknown>, kind: ApiError['kind']) {
  await expect(promise).rejects.toMatchObject({ kind });
}

let mock: MockApiClient;
let api: ApiClient;
const signInAs = (userId: string) => mock.controls.signInAs(userId);

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-11-30T12:00:00.000Z') });
  api = mock.client;
  await signInAs(users.carla);
});

describe('moderation access', () => {
  it('is restricted to moderators in every operation', async () => {
    await signInAs(users.ana);

    await expectApiError(api.moderation.queue(), 'forbidden');
    await expectApiError(api.moderation.get(songs.pending), 'forbidden');
    await expectApiError(
      api.moderation.review(songs.pending, pendingVersionId, approve),
      'forbidden',
    );
    await expectApiError(api.moderation.takeDown(songs.morningLight, 'motivo'), 'forbidden');
    await expectApiError(api.moderation.dismissReports(songs.reported, 'motivo'), 'forbidden');
  });
});

describe('moderation queue', () => {
  it('lists new songs and proposals waiting, and open reports', async () => {
    await signInAs(users.ana);
    await api.songs.proposeVersion(songs.morningLight, proposal);
    await signInAs(users.carla);

    const queue = await api.moderation.queue();

    expect(queue.submissions.map((item) => [item.song.id, item.kind, item.authorName])).toEqual([
      [songs.pending, 'new-song', 'Ana Ribeiro'],
      [songs.morningLight, 'new-version', 'Ana Ribeiro'],
    ]);
    expect(queue.reports.map((item) => [item.song.id, item.reporterName])).toEqual([
      [songs.reported, 'Bruno Lima'],
    ]);
    expect(queue.history).toEqual([]);
  });

  it('describes one case with what is published and what is waiting', async () => {
    await signInAs(users.ana);
    await api.songs.proposeVersion(songs.morningLight, proposal);
    await signInAs(users.carla);

    const found = await api.moderation.get(songs.morningLight);

    expect(found.published?.revision).toBe(2);
    expect(found.pending?.revision).toBe(3);
    expect(found.authorName).toBe('Ana Ribeiro');
    await expectApiError(api.moderation.get('nope'), 'not_found');
  });
});

describe('review', () => {
  it('publishes an approved song and records who decided and why', async () => {
    await api.moderation.review(songs.pending, pendingVersionId, approve);

    await signInAs(users.bruno);
    expect((await api.songs.get(songs.pending)).song.status).toBe('published');
    await signInAs(users.carla);
    const queue = await api.moderation.queue();
    expect(queue.submissions).toEqual([]);
    expect(queue.history[0]).toMatchObject({
      action: 'version-approved',
      actorName: 'Carla Souza',
      songId: songs.pending,
      versionId: pendingVersionId,
      note: 'Versão aprovada.',
      at: '2026-11-30T12:00:00.000Z',
    });
  });

  it('makes an approved proposal the version in use', async () => {
    await signInAs(users.ana);
    const proposed = await api.songs.proposeVersion(songs.morningLight, proposal);
    await signInAs(users.carla);

    await api.moderation.review(songs.morningLight, proposed.id, approve);

    await signInAs(users.bruno);
    expect((await api.songs.get(songs.morningLight)).latest.id).toBe(proposed.id);
  });

  it('shows the author why a proposal was rejected, and lets them try again', async () => {
    await signInAs(users.ana);
    const proposed = await api.songs.proposeVersion(songs.morningLight, proposal);
    await signInAs(users.carla);

    await api.moderation.review(songs.morningLight, proposed.id, reject);

    await signInAs(users.ana);
    const detail = await api.songs.get(songs.morningLight);
    expect(detail.rejected?.rejectionReason).toBe(reject.reason);
    expect(detail.canPropose).toBe(true);
    expect(detail.latest.revision).toBe(2);
    expect((await api.songs.proposeVersion(songs.morningLight, proposal)).revision).toBe(4);
  });

  it('hides a rejected new song from everyone but its author and moderators', async () => {
    await api.moderation.review(songs.pending, pendingVersionId, reject);

    await signInAs(users.ana);
    expect((await api.songs.get(songs.pending)).song.status).toBe('rejected');
    await signInAs(users.bruno);
    await expectApiError(api.songs.get(songs.pending), 'not_found');
  });

  it('refuses a decision already taken', async () => {
    await api.moderation.review(songs.pending, pendingVersionId, approve);

    await expectApiError(
      api.moderation.review(songs.pending, pendingVersionId, reject),
      'conflict',
    );
    await expectApiError(api.moderation.review('nope', 'nope', approve), 'not_found');
  });

  it('keeps a rejected version out of setlists', async () => {
    await signInAs(users.ana);
    const proposed = await api.songs.proposeVersion(songs.morningLight, proposal);
    await signInAs(users.carla);
    await api.moderation.review(songs.morningLight, proposed.id, reject);
    await signInAs(users.ana);
    const state = await api.setlists.get(MOCK_IDS.events.rehearsal);
    const item = {
      itemKey: 'item-1',
      songId: songs.morningLight,
      songVersionId: proposed.id,
      moment: null,
      momentName: null,
      eventKey: 'G',
    };

    await expectApiError(
      api.setlists.saveDraft(MOCK_IDS.events.rehearsal, { items: [item] }, state.draftVersion),
      'validation',
    );
  });
});

describe('reports and take down', () => {
  it('lets anyone report a published song once', async () => {
    await signInAs(users.ana);

    await api.songs.report(songs.morningLight, 'Conferir a autorização');

    expect((await api.songs.get(songs.morningLight)).reportedByMe).toBe(true);
    await expectApiError(api.songs.report(songs.morningLight, 'de novo'), 'conflict');
    await expectApiError(api.songs.report(songs.reported, '  '), 'validation');
    await expectApiError(api.songs.report('nope', 'motivo'), 'not_found');
  });

  it('removes a song from the catalog and closes its reports', async () => {
    await api.moderation.takeDown(songs.reported, 'Sem autorização');

    const queue = await api.moderation.queue();
    expect(queue.reports).toEqual([]);
    expect(queue.history[0]).toMatchObject({ action: 'song-taken-down', note: 'Sem autorização' });
    await signInAs(users.bruno);
    await expectApiError(api.songs.get(songs.reported), 'not_found');
    await expectApiError(api.songs.getVersion(songs.reported, `${songs.reported}-v1`), 'not_found');
  });

  it('dismisses reports keeping the song available', async () => {
    await api.moderation.dismissReports(songs.reported, 'Autorização conferida');

    const queue = await api.moderation.queue();
    expect(queue.reports).toEqual([]);
    expect(queue.history[0]?.action).toBe('reports-dismissed');
    expect((await api.songs.get(songs.reported)).song.status).toBe('published');
  });

  it('refuses to act without a reason or without something to act on', async () => {
    await expectApiError(api.moderation.takeDown(songs.reported, ' '), 'validation');
    await expectApiError(api.moderation.takeDown(songs.pending, 'motivo'), 'conflict');
    await expectApiError(api.moderation.dismissReports(songs.reported, ''), 'validation');
    await expectApiError(api.moderation.dismissReports(songs.morningLight, 'x'), 'conflict');
  });
});

describe('a song sent by a moderator', () => {
  it('can be approved by the same person, and the case says it is theirs', async () => {
    const sent = await api.songs.submit({
      title: 'Canção da moderação (fictícia)',
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: [],
      seasons: [],
      links: { youtube: null, spotify: null },
    });

    await expect(api.moderation.get(sent.id)).resolves.toMatchObject({ ownSubmission: true });
    await api.moderation.review(sent.id, `${sent.id}-v1`, approve);
    await expect(api.songs.get(sent.id)).resolves.toMatchObject({ song: { status: 'published' } });
    await expect(api.moderation.get(songs.pending)).resolves.toMatchObject({
      ownSubmission: false,
    });
  });
});

describe('links proposed with a new version (BR19)', () => {
  const links = { youtube: 'https://youtu.be/abcDEF12_-3', spotify: null };

  async function proposeWithLinks() {
    await signInAs(users.ana);
    const created = await api.songs.proposeVersion(songs.morningLight, { ...proposal, links });
    await signInAs(users.carla);
    return created;
  }

  it('applies them to the song and audits it only when the moderator approves', async () => {
    const created = await proposeWithLinks();
    expect((await api.songs.get(songs.morningLight)).song.links.youtube).not.toBe(links.youtube);

    await api.moderation.review(songs.morningLight, created.id, approve);

    expect((await api.songs.get(songs.morningLight)).song.links).toEqual(links);
    const actions = (await api.moderation.queue()).history
      .filter((entry) => entry.songId === songs.morningLight)
      .map((entry) => entry.action);
    expect(actions).toEqual(expect.arrayContaining(['version-approved', 'links-changed']));
  });

  it('drops them when the moderator rejects the version', async () => {
    const created = await proposeWithLinks();
    const before = (await api.songs.get(songs.morningLight)).song.links;

    await api.moderation.review(songs.morningLight, created.id, reject);

    expect((await api.songs.get(songs.morningLight)).song.links).toEqual(before);
  });
});

describe('tags proposed with a new version (BR21)', () => {
  const tags = { moments: ['communion'], seasons: ['advent'], themes: ['mass'] } as const;

  async function proposeWithTags() {
    await signInAs(users.ana);
    const created = await api.songs.proposeVersion(songs.morningLight, { ...proposal, tags });
    await signInAs(users.carla);
    return created;
  }

  it('applies them to the song and audits it only when the moderator approves', async () => {
    const created = await proposeWithTags();

    await api.moderation.review(songs.morningLight, created.id, approve);

    expect((await api.songs.get(songs.morningLight)).song.tags).toMatchObject(tags);
    const actions = (await api.moderation.queue()).history
      .filter((entry) => entry.songId === songs.morningLight)
      .map((entry) => entry.action);
    expect(actions).toEqual(expect.arrayContaining(['version-approved', 'tags-changed']));
  });

  it('drops them when the moderator rejects the version', async () => {
    const created = await proposeWithTags();
    const before = (await api.songs.get(songs.morningLight)).song.tags;

    await api.moderation.review(songs.morningLight, created.id, reject);

    expect((await api.songs.get(songs.morningLight)).song.tags).toEqual(before);
  });
});

describe('a version proposed by the moderation (BR06)', () => {
  it('names who proposed it, and tells them the case is theirs', async () => {
    const created = await api.songs.proposeVersion(songs.morningLight, proposal);

    const { submissions } = await api.moderation.queue();

    expect(submissions.find((item) => item.version.id === created.id)).toMatchObject({
      kind: 'new-version',
      authorName: 'Carla Souza',
    });
    await expect(api.moderation.get(songs.morningLight)).resolves.toMatchObject({
      authorName: 'Carla Souza',
      ownSubmission: true,
    });
  });

  it('keeps naming who sent the song when no version waits', async () => {
    await expect(api.moderation.get(songs.morningLight)).resolves.toMatchObject({
      authorName: 'Ana Ribeiro',
      ownSubmission: false,
    });
  });
});

describe('importing songs', () => {
  const song = {
    title: 'Canção Importada',
    artists: ['Autor Exemplo'],
    chordPro: '[G]Luz',
    originalKey: 'G',
    moments: [],
  };

  it('publishes at once, refuses a repeated song and who has no such role', async () => {
    const { songId, status } = await api.songImports.import({ song, publish: true });
    expect(status).toBe('published');
    expect((await api.songs.get(songId)).song.status).toBe('published');
    await expect(api.songImports.import({ song, publish: true })).rejects.toMatchObject({
      message: 'song-already-published',
    });
    await signInAs(users.ana);
    await expectApiError(api.songImports.import({ song, publish: false }), 'forbidden');
  });
});
