import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiError } from '../errors';
import type { ApiClient } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';
import { mockHash } from './hash';

const now = () => new Date('2026-11-30T12:00:00.000Z');

async function expectApiError(promise: Promise<unknown>, kind: ApiError['kind']) {
  await expect(promise).rejects.toMatchObject({ name: 'ApiError', kind });
}

let mock: MockApiClient;
let api: ApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now });
  api = mock.client;
  await mock.controls.signInAs(MOCK_IDS.users.ana);
});

describe('session edge cases', () => {
  it('rejects unknown e-mails and empty passwords', async () => {
    await expectApiError(
      api.session.signIn({ email: 'x@exemplo.invalid', password: '1' }),
      'unauthorized',
    );
    await expectApiError(
      api.session.signIn({ email: 'ana@exemplo.invalid', password: '' }),
      'unauthorized',
    );
  });

  it('signs up a new user with only the personal space', async () => {
    const user = await api.session.signUp({
      displayName: ' Nova Pessoa ',
      email: 'Nova@Exemplo.invalid',
      password: '12345678',
    });

    expect(user).toMatchObject({ displayName: 'Nova Pessoa', email: 'nova@exemplo.invalid' });
    expect(await api.ministries.listMine()).toMatchObject([{ ministry: { kind: 'personal' } }]);
  });

  it('validates sign up data and refuses duplicated e-mails', async () => {
    await expectApiError(
      api.session.signUp({ displayName: 'A', email: 'sem-arroba', password: '12345678' }),
      'validation',
    );
    await expectApiError(
      api.session.signUp({ displayName: 'A', email: 'ana@exemplo.invalid', password: '12345678' }),
      'conflict',
    );
  });

  it('accepts password reset requests only for accounts that exist', async () => {
    await expect(api.session.requestPasswordReset('ana@exemplo.invalid')).resolves.toBeUndefined();
    await expectApiError(api.session.requestPasswordReset('invalido'), 'validation');
    await expectApiError(api.session.requestPasswordReset('ninguem@exemplo.invalid'), 'not_found');
  });
});

describe('ministries edge cases', () => {
  it('hides invitations from members who cannot manage members', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    expect((await api.ministries.get(MOCK_IDS.ministries.parish)).invitations).toEqual([]);
  });

  it('reports unknown ministries, roles and invitations', async () => {
    await expectApiError(api.ministries.get('nope'), 'not_found');
    await expectApiError(
      api.ministries.createInvitation(MOCK_IDS.ministries.parish, 'nope'),
      'validation',
    );
    await expectApiError(
      api.ministries.revokeInvitation(MOCK_IDS.ministries.parish, 'nope'),
      'not_found',
    );
    await expectApiError(api.ministries.acceptInvitation('nope'), 'not_found');
    await expectApiError(
      api.ministries.applyChange(MOCK_IDS.ministries.parish, {
        kind: 'revoke-member',
        memberId: 'nope',
      }),
      'not_found',
    );
  });

  it('refuses ministries without a name', async () => {
    await expectApiError(api.ministries.create({ name: ' ' }), 'validation');
  });

  it('adds the user to the ministry when accepting a valid invitation', async () => {
    const newcomer = await api.session.signUp({
      displayName: 'Pessoa Convidada',
      email: 'convidada@exemplo.invalid',
      password: '12345678',
    });

    const ministry = await api.ministries.acceptInvitation('invitation-pending');

    expect(ministry.id).toBe(MOCK_IDS.ministries.parish);
    await mock.controls.signInAs(MOCK_IDS.users.ana);
    const detail = await api.ministries.get(MOCK_IDS.ministries.parish);
    expect(detail.members.some((m) => m.userId === newcomer.id)).toBe(true);
  });

  it('refuses expired invitations', async () => {
    await expectApiError(api.ministries.acceptInvitation('invitation-expired'), 'conflict');
  });

  it('admits more than one person by the same link, with no deadline (BR13)', async () => {
    const { code, expiresAt } = await api.ministries.createInvitation(
      MOCK_IDS.ministries.parish,
      MOCK_IDS.roles.parishMusicians,
    );
    const newcomer = (name: string) =>
      api.session.signUp({
        displayName: name,
        email: `${name}@exemplo.invalid`,
        password: '12345678',
      });

    expect(expiresAt).toBeNull();
    for (const name of ['primeira', 'segunda']) {
      await newcomer(name);
      expect((await api.ministries.acceptInvitation(code)).id).toBe(MOCK_IDS.ministries.parish);
    }
  });

  it('previews an invitation without joining (BR49)', async () => {
    const role = { roleName: 'Músicos', alreadyMember: false };
    await api.session.signUp({
      displayName: 'Pessoa Convidada',
      email: 'convidada@exemplo.invalid',
      password: '12345678',
    });

    const preview = await api.ministries.previewInvitation(' invitation-pending ');

    expect(preview).toMatchObject({ ministry: { id: MOCK_IDS.ministries.parish }, ...role });
    expect((await api.ministries.listMine()).map(({ ministry }) => ministry.kind)).toEqual([
      'personal',
    ]);
    await expectApiError(api.ministries.previewInvitation('invitation-expired'), 'conflict');
    await expectApiError(api.ministries.previewInvitation('nope'), 'not_found');
  });

  it('says in the preview when the person already takes part', async () => {
    await expect(api.ministries.previewInvitation('invitation-pending')).resolves.toMatchObject({
      alreadyMember: true,
    });
  });

  it('brings back who was removed only by a link created after that (BR13)', async () => {
    const { parish } = MOCK_IDS.ministries;
    const { parishMusicians } = MOCK_IDS.roles;
    const old = await api.ministries.createInvitation(parish, parishMusicians);
    const { members } = await api.ministries.get(parish);
    const bruno = members.find((member) => member.userId === MOCK_IDS.users.bruno);
    await api.ministries.applyChange(parish, {
      kind: 'revoke-member',
      memberId: bruno?.id ?? '',
    });
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    await expectApiError(api.ministries.acceptInvitation(old.code), 'conflict');
  });

  it('cannot revoke an invitation twice', async () => {
    await expectApiError(
      api.ministries.revokeInvitation(MOCK_IDS.ministries.parish, 'invitation-revoked'),
      'conflict',
    );
  });

  it('applies valid membership changes', async () => {
    const detail = await api.ministries.applyChange(MOCK_IDS.ministries.parish, {
      kind: 'set-role-capabilities',
      roleId: MOCK_IDS.roles.parishMusicians,
      capabilities: ['manage_setlists'],
    });

    expect(detail.roles.find((r) => r.id === MOCK_IDS.roles.parishMusicians)?.capabilities).toEqual(
      ['manage_setlists'],
    );
  });
});

describe('events, songs and liturgy edge cases', () => {
  it('reports unknown events', async () => {
    await expectApiError(api.events.get('nope'), 'not_found');
    await expectApiError(api.events.cancel('nope'), 'not_found');
  });

  it('returns song versions and hides removed ones', async () => {
    const { morningLight, removed } = MOCK_IDS.songs;
    const version = await api.songs.getVersion(morningLight, `${morningLight}-v1`);

    expect(version.revision).toBe(1);
    await expectApiError(api.songs.getVersion(removed, `${removed}-v1`), 'not_found');
    await expectApiError(api.songs.getVersion('song-mercy', `${morningLight}-v1`), 'not_found');
    await expectApiError(api.songs.get('nope'), 'not_found');
  });

  it('validates song submissions', async () => {
    await expectApiError(
      api.songs.submit({ title: ' ', artists: [''], chordPro: '', originalKey: 'G', moments: [] }),
      'validation',
    );
  });

  it('keeps the seasons a submitted song is marked for', async () => {
    const song = await api.songs.submit({
      title: 'Canção do Advento',
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: ['entrance'],
      seasons: ['advent'],
      themes: ['mass'],
    });

    expect(song.tags.seasons).toEqual(['advent']);
  });

  it('keeps the categories a submitted song is marked for, once each', async () => {
    const submitted = {
      title: 'Sem categoria',
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
    };
    const song = await api.songs.submit({
      title: 'Canção de adoração',
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: [],
      themes: ['adoration', 'our_lady', 'adoration'],
    });

    expect(song.tags.themes).toEqual(['adoration', 'our_lady']);
    expect((await api.songs.submit({ ...submitted, moments: [] })).tags.themes).toEqual([]);
  });

  it('lets moderators read pending songs', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.carla);

    expect((await api.songs.get(MOCK_IDS.songs.pending)).song.status).toBe('pending');
  });

  it('filters by season and clamps pagination', async () => {
    const page = await api.songs.search({ query: '', season: 'advent', page: 0, pageSize: 1000 });

    expect(page.page).toBe(1);
    expect(page.pageSize).toBe(100);
    expect(page.items.every((s) => s.tags.seasons.includes('advent'))).toBe(true);
  });

  it('lists the mock days of a month', async () => {
    const days = await api.liturgy.month(2026, 12);

    expect(days.length).toBeGreaterThan(0);
    expect(days.every((d) => d.date.startsWith('2026-12-'))).toBe(true);
  });

  it('returns no suggestions for an empty catalog', async () => {
    mock.controls.set({ emptyCatalog: true });

    expect(await api.liturgy.suggestions({ date: '2026-12-06', moment: 'entrance' })).toEqual([]);
  });
});

describe('setlists and offline edge cases', () => {
  it('refuses saving drafts without permission', async () => {
    await mock.controls.signInAs(MOCK_IDS.users.bruno);

    await expectApiError(
      api.setlists.saveDraft(MOCK_IDS.events.sundayMass, { items: [] }, 1),
      'forbidden',
    );
  });

  it('refuses publishing an empty setlist', async () => {
    await expectApiError(api.setlists.publish(MOCK_IDS.events.rehearsal, 'k'), 'validation');
  });

  it('reports unknown setlists and unpublished manifests', async () => {
    await expectApiError(api.setlists.get('nope'), 'not_found');
    await expectApiError(api.offline.manifest(MOCK_IDS.events.rehearsal), 'not_found');
    await expectApiError(api.offline.manifest('nope'), 'not_found');
  });

  it('creates an empty setlist for new events', async () => {
    const event = await api.events.create({
      ministryId: MOCK_IDS.ministries.parish,
      type: 'rehearsal',
      title: 'Ensaio extra',
      startsAt: '2026-12-10T22:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Salão',
    });

    expect((await api.setlists.get(event.id)).draft.items).toEqual([]);
  });
});

describe('mock infrastructure', () => {
  it('hashes content deterministically', () => {
    expect(mockHash('abc')).toBe(mockHash('abc'));
    expect(mockHash('abc')).not.toBe(mockHash('abd'));
    expect(mockHash('')).toHaveLength(8);
  });

  it('notifies subscribers about control changes until unsubscribed', () => {
    const listener = vi.fn();
    const unsubscribe = mock.controls.subscribe(listener);

    mock.controls.set({ emptyCatalog: true });
    unsubscribe();
    mock.controls.set({ emptyCatalog: false });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(mock.controls.get().emptyCatalog).toBe(false);
  });

  it('waits for the configured latency', async () => {
    vi.useFakeTimers();
    const slow = createMockApiClient({ latencyMs: 300, now });
    let settled = false;
    const pending = slow.client.session.me().then(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(299);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toBe(true);
    vi.useRealTimers();
  });

  it('uses the real clock by default', async () => {
    const defaults = createMockApiClient();
    defaults.controls.set({ latencyMs: 0 });
    await defaults.controls.signInAs(MOCK_IDS.users.ana);

    const invitation = await defaults.client.ministries.createInvitation(
      MOCK_IDS.ministries.parish,
      MOCK_IDS.roles.parishMusicians,
    );

    expect(Math.abs(new Date(invitation.createdAt).getTime() - Date.now())).toBeLessThan(60_000);
  });
});

describe('Google in the demonstration (ADR-029)', () => {
  it('has no Google to enter with, and says how the account signs in', async () => {
    await expectApiError(api.session.signInWithGoogle('qualquer'), 'server');
    await expect(api.session.signInMethods()).resolves.toEqual({ password: true, google: false });
  });

  it('links Google only with the password, once', async () => {
    await expectApiError(api.session.linkGoogle({ idToken: 'x', password: '' }), 'forbidden');

    await api.session.linkGoogle({ idToken: 'x', password: 'qualquer' });

    await expect(api.session.signInMethods()).resolves.toEqual({ password: true, google: true });
    await expectApiError(
      api.session.linkGoogle({ idToken: 'y', password: 'qualquer' }),
      'conflict',
    );
  });

  it('has no account without a password, so it never creates one (ADR-038)', async () => {
    await expectApiError(
      api.session.createPassword({ idToken: 'x', password: 'senha-longa' }),
      'conflict',
    );
  });

  it('needs a session', async () => {
    await api.session.signOut();

    await expectApiError(api.session.signInMethods(), 'unauthorized');
    await expectApiError(api.session.linkGoogle({ idToken: 'x', password: 'y' }), 'unauthorized');
    await expectApiError(
      api.session.createPassword({ idToken: 'x', password: 'senha-longa' }),
      'unauthorized',
    );
  });
});
