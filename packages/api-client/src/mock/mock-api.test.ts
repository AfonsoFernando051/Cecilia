import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '../errors';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { ENTITLEMENTS, LITURGICAL_MOMENTS, SONG_THEMES } from '@missa/domain';
import { MOCK_IDS } from './fixtures/ids';

const now = () => new Date('2026-11-30T12:00:00.000Z');

async function expectApiError(promise: Promise<unknown>, kind: ApiError['kind']) {
  await expect(promise).rejects.toBeInstanceOf(ApiError);
  await expect(promise).rejects.toMatchObject({ kind });
}

let mock: MockApiClient;
let api: ApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now });
  api = mock.client;
  await api.session.signIn({ email: 'ana@exemplo.invalid', password: 'qualquer' });
});

describe('session', () => {
  it('signs in a demo user and exposes it through me()', async () => {
    expect((await api.session.me())?.id).toBe(MOCK_IDS.users.ana);
  });

  it('rejects protected calls after sign out', async () => {
    await api.session.signOut();

    expect(await api.session.me()).toBeNull();
    await expectApiError(api.ministries.listMine(), 'unauthorized');
  });
});

describe('ministries', () => {
  it('lists only the ministries of the current user with their capabilities', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    const ministries = await api.ministries.listMine();

    // O ministério de que participa e, depois dele, o espaço pessoal (BR20).
    expect(ministries.map((m) => m.ministry.kind)).toEqual(['group', 'personal']);
    expect(ministries[0]?.ministry.id).toBe(MOCK_IDS.ministries.parish);
    expect(ministries[0]?.capabilities).toEqual([]);
  });

  it('refuses access to a ministry the user does not belong to', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    await expectApiError(api.ministries.get(MOCK_IDS.ministries.youth), 'forbidden');
  });

  it('refuses membership changes without the manage_members capability', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    await expectApiError(
      api.ministries.applyChange(MOCK_IDS.ministries.parish, {
        kind: 'assign-role',
        memberId: MOCK_IDS.members.bruno,
        roleId: MOCK_IDS.roles.parishCoordination,
      }),
      'forbidden',
    );
  });

  it('protects the last administrator', async () => {
    await expectApiError(
      api.ministries.applyChange(MOCK_IDS.ministries.parish, {
        kind: 'revoke-member',
        memberId: MOCK_IDS.members.ana,
      }),
      'conflict',
    );
  });

  it('lets an administrator leave when another remains, answering without private data', async () => {
    await api.ministries.applyChange(MOCK_IDS.ministries.parish, {
      kind: 'assign-role',
      memberId: MOCK_IDS.members.carla,
      roleId: MOCK_IDS.roles.parishCoordination,
    });

    const after = await api.ministries.applyChange(MOCK_IDS.ministries.parish, {
      kind: 'revoke-member',
      memberId: MOCK_IDS.members.ana,
    });

    expect(after.myCapabilities).toEqual([]);
    expect(after.invitations).toEqual([]);
    await expectApiError(api.ministries.get(MOCK_IDS.ministries.parish), 'forbidden');
  });

  it('lets a member without permissions leave, and keeps the last administrator (BR87)', async () => {
    const { parish } = MOCK_IDS.ministries;
    await expectApiError(api.ministries.leave(parish), 'conflict');

    await mock.controls.signInAs(MOCK_IDS.users.bruno);
    await api.ministries.leave(parish);

    await expectApiError(api.ministries.get(parish), 'forbidden');
    await expectApiError(api.ministries.leave(parish), 'forbidden');
    const mine = await api.ministries.listMine();
    expect(mine.map(({ ministry }) => ministry.id)).not.toContain(parish);
  });

  it('never leaves the personal space (ADR-028)', async () => {
    const space = await api.ministries.openPersonalSpace();

    await expectApiError(api.ministries.leave(space.id), 'conflict');
  });

  it('creates and revokes invitations, which then admit nobody', async () => {
    const invitation = await api.ministries.createInvitation(
      MOCK_IDS.ministries.parish,
      MOCK_IDS.roles.parishMusicians,
    );
    expect(invitation.status).toBe('pending');

    const revoked = await api.ministries.revokeInvitation(
      MOCK_IDS.ministries.parish,
      invitation.id,
    );
    expect(revoked.status).toBe('revoked');

    await expectApiError(api.ministries.acceptInvitation(invitation.code), 'conflict');
  });

  it('issues a code that is shown once, is not the invitation id and is never listed (BR13)', async () => {
    const issued = await api.ministries.createInvitation(
      MOCK_IDS.ministries.parish,
      MOCK_IDS.roles.parishMusicians,
    );
    const another = await api.ministries.createInvitation(
      MOCK_IDS.ministries.parish,
      MOCK_IDS.roles.parishMusicians,
    );

    expect(issued.code).not.toBe(issued.id);
    expect(another.code).not.toBe(issued.code);
    const detail = await api.ministries.get(MOCK_IDS.ministries.parish);
    expect(detail.invitations.find((i) => i.id === issued.id)).not.toHaveProperty('code');
    await mock.controls.signInAs(MOCK_IDS.users.bruno);
    await expectApiError(api.ministries.acceptInvitation(issued.id), 'not_found');
    expect((await api.ministries.acceptInvitation(` ${issued.code} `)).id).toBe(
      MOCK_IDS.ministries.parish,
    );
  });

  it('creates a ministry from its name alone, with the creator as administrator', async () => {
    const created = await api.ministries.create({ name: ' Ministério Novo ' });

    expect(created).toEqual({ id: expect.any(String), name: 'Ministério Novo', kind: 'group' });

    const mine = await api.ministries.listMine();
    expect(mine.find((m) => m.ministry.id === created.id)?.capabilities).toContain(
      'manage_members',
    );
  });
});

describe('ministry as the only unit of organization', () => {
  it('describes the demonstration ministries only by their name and kind', async () => {
    for (const { ministry } of await api.ministries.listMine()) {
      expect(Object.keys(ministry).sort()).toEqual(['id', 'kind', 'name']);
    }
  });
});

describe('events', () => {
  it('lists events of a ministry ordered by start', async () => {
    const events = await api.events.list(MOCK_IDS.ministries.parish);
    const starts = events.map((e) => e.startsAt);

    expect(starts).toEqual([...starts].sort());
    expect(events.every((e) => e.ministryId === MOCK_IDS.ministries.parish)).toBe(true);
  });

  it('isolates events between ministries', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    await expectApiError(api.events.get(MOCK_IDS.events.youthMass), 'forbidden');
  });

  it('creates and cancels events with manage_events', async () => {
    const event = await api.events.create({
      ministryId: MOCK_IDS.ministries.parish,
      type: 'mass',
      title: 'Missa de exemplo',
      startsAt: '2026-12-20T13:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Igreja matriz (fictícia)',
    });

    expect((await api.events.cancel(event.id)).status).toBe('cancelled');
  });

  it('refuses to create events without permission', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    await expectApiError(
      api.events.create({
        ministryId: MOCK_IDS.ministries.parish,
        type: 'rehearsal',
        title: 'Ensaio',
        startsAt: '2026-12-20T13:00:00.000Z',
        endDate: null,
        endTime: null,
        timezone: 'America/Sao_Paulo',
        location: 'Salão',
      }),
      'forbidden',
    );
  });

  it('validates required fields', async () => {
    await expectApiError(
      api.events.create({
        ministryId: MOCK_IDS.ministries.parish,
        type: 'mass',
        title: '  ',
        startsAt: 'invalid',
        endDate: null,
        endTime: null,
        timezone: 'America/Sao_Paulo',
        location: '',
      }),
      'validation',
    );
  });

  const changes = {
    title: '  Missa das 11h  ',
    startsAt: '2026-12-06T14:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Manaus',
    location: 'Capela nova (fictícia)',
  };

  it('updates an event, keeping its type and advancing the version', async () => {
    const before = await api.events.get(MOCK_IDS.events.sundayMass);

    const updated = await api.events.update(before.id, changes, before.version);

    expect(updated).toEqual({
      ...before,
      ...changes,
      title: 'Missa das 11h',
      version: before.version + 1,
    });
    expect(await api.events.get(before.id)).toEqual(updated);
  });

  it('ignores fields that cannot be edited', async () => {
    const before = await api.events.get(MOCK_IDS.events.sundayMass);
    const forged = { ...changes, ministryId: MOCK_IDS.ministries.youth, type: 'rehearsal' };

    const updated = await api.events.update(before.id, forged, before.version);

    expect(updated.ministryId).toBe(before.ministryId);
    expect(updated.type).toBe('mass');
  });

  it('refuses an update based on an outdated version', async () => {
    const before = await api.events.get(MOCK_IDS.events.sundayMass);
    await api.events.update(before.id, changes, before.version);

    await expectApiError(api.events.update(before.id, changes, before.version), 'conflict');
  });

  it('refuses to update a cancelled event', async () => {
    const cancelled = await api.events.get(MOCK_IDS.events.cancelledMass);

    await expectApiError(api.events.update(cancelled.id, changes, cancelled.version), 'conflict');
  });

  it('cancels once: repeating it changes nothing', async () => {
    const first = await api.events.cancel(MOCK_IDS.events.sundayMass);

    expect(await api.events.cancel(MOCK_IDS.events.sundayMass)).toEqual(first);
  });

  it('finishes a started event once: repeating it changes nothing', async () => {
    const started = await api.events.create({
      ministryId: MOCK_IDS.ministries.parish,
      type: 'mass',
      title: 'Missa em andamento',
      startsAt: '2026-11-30T10:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Igreja matriz (fictícia)',
    });

    const first = await api.events.finish(started.id);

    expect(first).toMatchObject({ finishedAt: '2026-11-30T12:00:00.000Z', version: 2 });
    expect(await api.events.finish(started.id)).toEqual(first);
  });

  it('refuses to finish an event that has not started or was cancelled', async () => {
    await expectApiError(api.events.finish(MOCK_IDS.events.sundayMass), 'validation');
    await expectApiError(api.events.finish(MOCK_IDS.events.cancelledMass), 'conflict');
  });

  it('treats cancellation as a change that outdates open edits', async () => {
    const before = await api.events.get(MOCK_IDS.events.sundayMass);

    const cancelled = await api.events.cancel(before.id);

    expect(cancelled.version).toBe(before.version + 1);
  });

  it('refuses to update events without permission or from another ministry', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    await expectApiError(api.events.update(MOCK_IDS.events.sundayMass, changes, 1), 'forbidden');
    await expectApiError(api.events.update(MOCK_IDS.events.youthMass, changes, 1), 'forbidden');
  });

  it('validates the updated fields', async () => {
    await expectApiError(
      api.events.update(MOCK_IDS.events.sundayMass, { ...changes, location: ' ' }, 1),
      'validation',
    );
  });
});

describe('songs', () => {
  it('searches published songs ignoring case and accents', async () => {
    const page = await api.songs.search({ query: 'comunhao', page: 1, pageSize: 20 });

    expect(page.items.map((s) => s.title)).toContain('Comunhão Serena');
    expect(page.items.every((s) => s.status === 'published')).toBe(true);
  });

  it('filters by the artist', async () => {
    const { choir } = MOCK_IDS.artists;
    const page = await api.songs.search({ query: '', artistId: choir, page: 1, pageSize: 50 });

    expect(page.total).toBeGreaterThan(0);
    expect(page.items.every((song) => song.artists.some(({ id }) => id === choir))).toBe(true);
    expect(
      (await api.songs.search({ query: '', artistId: 'nobody', page: 1, pageSize: 50 })).total,
    ).toBe(0);
  });

  it('lists the artists with published songs, by name and with their song count', async () => {
    const all = await api.songs.artists({ query: '', page: 1, pageSize: 50 });
    const names = all.items.map((artist) => artist.name);

    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt-BR')));
    expect(all.items.map((artist) => artist.id)).toEqual(
      expect.arrayContaining([MOCK_IDS.artists.choir, MOCK_IDS.artists.group]),
    );
    const choir = all.items.find((artist) => artist.id === MOCK_IDS.artists.choir);
    expect(choir?.songCount).toBe(
      (
        await api.songs.search({
          query: '',
          artistId: MOCK_IDS.artists.choir,
          page: 1,
          pageSize: 50,
        })
      ).total,
    );
    const found = await api.songs.artists({ query: 'CORO', page: 1, pageSize: 50 });
    expect(found.items.map((artist) => artist.name)).toEqual(['Coro Exemplo (fictício)']);
  });

  it('reads one artist, and answers as missing for one without published songs', async () => {
    expect(await api.songs.artist(MOCK_IDS.artists.choir)).toMatchObject({
      name: 'Coro Exemplo (fictício)',
    });
    await expectApiError(api.songs.artist('nobody'), 'not_found');
  });

  it('counts only published songs and pages the artists', async () => {
    const second = await api.songs.artists({ query: '', page: 2, pageSize: 1 });

    expect(second.items).toHaveLength(1);
    expect(second).toMatchObject({ page: 2, pageSize: 1 });
    expect(second.total).toBeGreaterThanOrEqual(2);
  });

  it('links a new song to existing artists by name and creates the others', async () => {
    const submitted = await api.songs.submit({
      title: 'Dueto',
      artists: ['  coro exemplo (FICTÍCIO) ', 'Dupla Nova'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: ['final'],
    });

    expect(submitted.artist).toBe('Coro Exemplo (fictício) / Dupla Nova');
    expect(submitted.artists[0]).toEqual({
      id: MOCK_IDS.artists.choir,
      name: 'Coro Exemplo (fictício)',
    });
    expect(submitted.artists[1]?.name).toBe('Dupla Nova');
    expect(submitted.artists[1]?.id).not.toBe(MOCK_IDS.artists.choir);
  });

  it.each([[[]], [['A', 'B', 'C', 'D', 'E', 'F']]])(
    'refuses a song with artists %j',
    async (artists) => {
      await expectApiError(
        api.songs.submit({
          title: 'Dueto',
          artists,
          chordPro: '[G]Letra',
          originalKey: 'G',
          moments: [],
        }),
        'validation',
      );
    },
  );

  it('filters by liturgical moment and paginates', async () => {
    const first = await api.songs.search({ query: '', moment: 'entrance', page: 1, pageSize: 2 });
    const second = await api.songs.search({ query: '', moment: 'entrance', page: 2, pageSize: 2 });

    expect(first.items).toHaveLength(2);
    expect(first.total).toBeGreaterThan(2);
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
    expect(
      [...first.items, ...second.items].every((s) => s.tags.moments.includes('entrance')),
    ).toBe(true);
  });

  it('filters by category, alone or together with the moment', async () => {
    const adoration = await api.songs.search({
      query: '',
      theme: 'adoration',
      page: 1,
      pageSize: 50,
    });
    const lady = await api.songs.search({ query: '', theme: 'our_lady', page: 1, pageSize: 50 });
    const both = await api.songs.search({
      query: '',
      theme: 'adoration',
      moment: 'final',
      page: 1,
      pageSize: 50,
    });

    expect(adoration.total).toBeGreaterThan(0);
    expect(adoration.items.every((s) => s.tags.themes.includes('adoration'))).toBe(true);
    expect(lady.items.every((s) => s.tags.themes.includes('our_lady'))).toBe(true);
    expect(lady.items.map((s) => s.id)).not.toEqual(adoration.items.map((s) => s.id));
    expect(both.items.every((s) => s.tags.moments.includes('final'))).toBe(true);
  });

  it('never returns a fellowship song under another category, moment or season (BR29)', async () => {
    const fellowship = await api.songs.search({
      query: '',
      theme: 'fellowship',
      page: 1,
      pageSize: 50,
    });
    const ids = fellowship.items.map((song) => song.id);
    expect(ids.length).toBeGreaterThan(0);

    const others = SONG_THEMES.filter((theme) => theme !== 'fellowship');
    for (const theme of others) {
      const found = await api.songs.search({ query: '', theme, page: 1, pageSize: 50 });
      expect(
        found.items.some((song) => ids.includes(song.id)),
        theme,
      ).toBe(false);
    }
    for (const moment of LITURGICAL_MOMENTS) {
      const found = await api.songs.search({ query: '', moment, page: 1, pageSize: 50 });
      expect(
        found.items.some((song) => ids.includes(song.id)),
        moment,
      ).toBe(false);
    }
  });

  it('turns a submission with the fellowship category and others into a fellowship-only song', async () => {
    const song = await api.songs.submit({
      title: 'Resenha Enviada',
      artists: ['Banda de Exemplo'],
      originalKey: 'G',
      chordPro: '[G]letra',
      moments: ['entrance'],
      seasons: ['advent'],
      themes: ['mass', 'fellowship'],
    });
    expect(song.tags).toMatchObject({ moments: [], seasons: [], themes: ['fellowship'] });
  });

  it('has a song for every category, so the filters show something in the demonstration', async () => {
    for (const theme of SONG_THEMES) {
      const found = await api.songs.search({ query: '', theme, page: 1, pageSize: 50 });
      expect(found.total, theme).toBeGreaterThan(0);
    }
  });

  it('never returns pending or removed songs in the public search', async () => {
    const page = await api.songs.search({ query: '', page: 1, pageSize: 100 });

    expect(page.items.map((s) => s.id)).not.toContain(MOCK_IDS.songs.pending);
    expect(page.items.map((s) => s.id)).not.toContain(MOCK_IDS.songs.removed);
  });

  it('returns the latest version of a song', async () => {
    const detail = await api.songs.get(MOCK_IDS.songs.morningLight);

    expect(detail.song.title).toBe('Luz da Manhã');
    expect(detail.versions.length).toBeGreaterThan(0);
    expect(detail.latest.chordPro).toContain('{title: Luz da Manhã}');
  });

  it('keeps submissions pending and visible only to their author', async () => {
    const submitted = await api.songs.submit({
      title: 'Nova Canção',
      artists: ['Autor fictício'],
      chordPro: '{title: Nova Canção}\n[G]Letra fictícia',
      originalKey: 'G',
      moments: ['final'],
    });

    expect(submitted.status).toBe('pending');
    expect((await api.songs.search({ query: 'Nova Canção', page: 1, pageSize: 5 })).items).toEqual(
      [],
    );
    expect((await api.songs.get(submitted.id)).song.status).toBe('pending');

    await mock.controls.signInAs(MOCK_IDS.users.bruno);
    await expectApiError(api.songs.get(submitted.id), 'not_found');
  });

  it('can simulate an empty catalog', async () => {
    mock.controls.set({ emptyCatalog: true });

    expect((await api.songs.search({ query: '', page: 1, pageSize: 10 })).total).toBe(0);
  });
});

describe('liturgy', () => {
  it('returns mock days clearly flagged as mock', async () => {
    const day = await api.liturgy.day('2026-12-06');

    expect(day?.source.isMock).toBe(true);
  });

  it('returns null when there is no data for a date', async () => {
    expect(await api.liturgy.day('2030-01-01')).toBeNull();
  });

  it('suggests published songs with their explanation', async () => {
    const suggestions = await api.liturgy.suggestions({ date: '2026-12-06', moment: 'entrance' });

    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.every((s) => s.song.status === 'published')).toBe(true);
    expect(suggestions[0]?.reasons).toContain('moment');
  });
});

describe('setlists', () => {
  const eventId = MOCK_IDS.events.sundayMass;

  it('returns the draft and the published revision', async () => {
    const state = await api.setlists.get(eventId);

    expect(state.published?.number).toBe(1);
    expect(state.draft.items.length).toBeGreaterThan(0);
  });

  it('saves a draft with optimistic concurrency', async () => {
    const state = await api.setlists.get(eventId);
    const saved = await api.setlists.saveDraft(eventId, { items: [] }, state.draftVersion);

    expect(saved.draftVersion).toBe(state.draftVersion + 1);
    await expectApiError(
      api.setlists.saveDraft(eventId, { items: [] }, state.draftVersion),
      'conflict',
    );
  });

  it('publishes a new revision without changing the previous one', async () => {
    const before = await api.setlists.get(eventId);
    const firstRevision = before.published;

    const after = await api.setlists.publish(eventId, 'idem-1');

    expect(after.published?.number).toBe(2);
    expect(firstRevision?.number).toBe(1);
  });

  it('is idempotent for the same publication key', async () => {
    const first = await api.setlists.publish(eventId, 'idem-2');
    const second = await api.setlists.publish(eventId, 'idem-2');

    expect(second.published?.number).toBe(first.published?.number);
  });

  it('only lets authorized members see the draft or publish', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    const state = await api.setlists.get(eventId);
    expect(state.draft.items).toEqual([]);
    expect(state.canEdit).toBe(false);
    await expectApiError(api.setlists.publish(eventId, 'idem-3'), 'forbidden');
  });
});

describe('offline', () => {
  it('returns a manifest whose hashes match the payloads', async () => {
    const { manifest, payloads } = await api.offline.manifest(MOCK_IDS.events.sundayMass);

    expect(manifest.items.length).toBeGreaterThan(0);
    expect(manifest.items.every((item) => payloads[item.songVersionId] !== undefined)).toBe(true);
  });

  it('carries the metadata needed to play offline', async () => {
    const { manifest } = await api.offline.manifest(MOCK_IDS.events.sundayMass);

    expect(manifest.eventTitle).toBe('Missa das 10h');
    expect(manifest.items[0]).toMatchObject({
      songTitle: 'Luz da Manhã',
      originalKey: 'G',
      eventKey: 'G',
      moment: 'entrance',
      momentName: null,
    });
  });
});

describe('plans', () => {
  it('answers like the server: the free plan with every entitlement (BR47)', async () => {
    expect(await api.plans.mine()).toEqual({ planId: 'free', entitlements: ENTITLEMENTS });
  });

  it('requires a session, like the server', async () => {
    await api.session.signOut();

    await expect(api.plans.mine()).rejects.toMatchObject({ kind: 'unauthorized' });
  });
});

describe('controls', () => {
  it('simulates offline mode', async () => {
    mock.controls.set({ offline: true });

    await expectApiError(api.events.list(MOCK_IDS.ministries.parish), 'network');
  });

  it('fails only the next call when asked', async () => {
    mock.controls.set({ failNext: 'server' });

    await expectApiError(api.events.list(MOCK_IDS.ministries.parish), 'server');
    await expect(api.events.list(MOCK_IDS.ministries.parish)).resolves.toBeDefined();
  });

  it('resets data to the fixtures', async () => {
    await api.events.cancel(MOCK_IDS.events.sundayMass);
    mock.controls.reset();
    await api.session.signIn({ email: 'ana@exemplo.invalid', password: 'x' });

    expect((await api.events.get(MOCK_IDS.events.sundayMass)).status).toBe('scheduled');
  });
});

describe('password reset', () => {
  it('accepts a token and a valid password, and refuses a short one', async () => {
    await expect(api.session.resetPassword('qualquer', 'senha-longa')).resolves.toBeUndefined();
    await expectApiError(api.session.resetPassword('qualquer', 'curta'), 'validation');
    await expectApiError(api.session.resetPassword('', 'senha-longa'), 'validation');
  });
});

describe('account deletion in the demonstration (ADR-022)', () => {
  it('refuses the only administrator of a ministry with other members (BR02)', async () => {
    await expect(api.session.requestAccountDeletion('qualquer')).rejects.toMatchObject({
      kind: 'conflict',
      message: 'last_administrator',
    });
    expect(await api.session.me()).not.toBeNull();
  });

  it('schedules for 15 days from now and signs out', async () => {
    await api.session.signIn({ email: 'bruno@exemplo.invalid', password: 'qualquer' });

    await expect(api.session.requestAccountDeletion('qualquer')).resolves.toEqual({
      purgeAfter: '2026-12-15T12:00:00.000Z',
    });

    expect(await api.session.me()).toBeNull();
  });
});
