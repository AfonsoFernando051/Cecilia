/**
 * Os adaptadores de ministérios e eventos dos apps contra a API de verdade, pelos dois
 * transportes: cookies com CSRF (web) e token (app).
 */
import { createRealApiClient } from '@missa/api-client/http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clientFixtures, person } from './client-fixtures';
import { startHarness, type Harness } from './harness';
import { resetTokenIn, waitForMail } from './mailbox';

let api: Harness;
const { browser, device } = clientFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const transports = [
  ['web (cookies)', () => browser().session],
  ['app (token)', () => device().openApp()],
] as const;

describe.each(transports)('ministries and events, %s', (_, newSession) => {
  /** Uma pessoa nova, conectada, com o cliente que o app dela usaria. */
  async function somebody() {
    const input = person();
    const session = newSession();
    let ends = 0;
    session.onEnded(() => {
      ends += 1;
    });
    const user = await session.signUp(input);
    return { input, user, client: createRealApiClient(session), ends: () => ends };
  }

  async function coordinator() {
    const admin = await somebody();
    const ministry = await admin.client.ministries.create({ name: 'Coro de teste' });
    const detail = await admin.client.ministries.get(ministry.id);
    const roleId = (name: string) => detail.roles.find((role) => role.name === name)?.id ?? '';
    return { ...admin, ministry, musicians: roleId('Músicos') };
  }

  const mass = (ministryId: string, location: string) => ({
    ministryId,
    type: 'mass' as const,
    title: 'Missa das 10h',
    startsAt: '2027-01-10T13:00:00.000Z',
    timezone: 'America/Sao_Paulo',
    location,
  });

  it('creates a ministry, invites somebody and manages that membership', async () => {
    const admin = await coordinator();
    const guest = await somebody();
    const { ministries } = admin.client;
    expect(await ministries.listMine()).toMatchObject([
      { ministry: admin.ministry, roleName: 'Coordenação', memberCount: 1 },
    ]);

    const issued = await ministries.createInvitation(admin.ministry.id, admin.musicians);
    await expect(guest.client.ministries.acceptInvitation(issued.code)).resolves.toEqual(
      admin.ministry,
    );
    const unused = await ministries.createInvitation(admin.ministry.id, admin.musicians);
    await expect(ministries.revokeInvitation(admin.ministry.id, unused.id)).resolves.toMatchObject({
      status: 'revoked',
    });
    const joined = await ministries.applyChange(admin.ministry.id, {
      kind: 'set-role-capabilities',
      roleId: admin.musicians,
      capabilities: ['manage_events'],
    });
    const member = joined.members.find((candidate) => candidate.userId === guest.user.id);
    expect(await guest.client.ministries.listMine()).toMatchObject([
      { capabilities: ['manage_events'], memberCount: 2 },
    ]);

    await ministries.applyChange(admin.ministry.id, {
      kind: 'revoke-member',
      memberId: member?.id ?? '',
    });

    expect(await guest.client.ministries.listMine()).toEqual([]);
    await expect(guest.client.ministries.get(admin.ministry.id)).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });

  it('keeps the last administrator, telling why', async () => {
    const admin = await coordinator();
    const detail = await admin.client.ministries.get(admin.ministry.id);

    await expect(
      admin.client.ministries.applyChange(admin.ministry.id, {
        kind: 'assign-role',
        memberId: detail.members[0]?.id ?? '',
        roleId: admin.musicians,
      }),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'last-admin' });
  });

  it('creates, changes and cancels events, reusing the places', async () => {
    const admin = await coordinator();
    const { events } = admin.client;

    const created = await events.create(mass(admin.ministry.id, 'Salão paroquial'));
    await expect(events.list(admin.ministry.id)).resolves.toEqual([created]);
    await expect(events.get(created.id)).resolves.toEqual(created);
    await expect(events.suggestLocations(admin.ministry.id, 'salao')).resolves.toMatchObject([
      { name: 'Salão paroquial' },
    ]);

    const changed = await events.update(
      created.id,
      { ...created, location: 'Matriz' },
      created.version,
    );
    expect(changed).toMatchObject({ location: 'Matriz', version: created.version + 1 });
    await expect(events.update(created.id, changed, created.version)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'stale-event',
    });

    const cancelled = await events.cancel(created.id);
    expect(cancelled.status).toBe('cancelled');
    await expect(events.update(created.id, cancelled, cancelled.version)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'event-cancelled',
    });
  });

  it('keeps one account away from the data of another', async () => {
    const admin = await coordinator();
    const event = await admin.client.events.create(mass(admin.ministry.id, 'Matriz'));
    const stranger = await somebody();
    const forbidden = { kind: 'forbidden' };

    await expect(stranger.client.ministries.listMine()).resolves.toEqual([]);
    for (const attempt of [
      () => stranger.client.ministries.get(admin.ministry.id),
      () => stranger.client.events.list(admin.ministry.id),
      () => stranger.client.events.get(event.id),
      () => stranger.client.events.suggestLocations(admin.ministry.id, ''),
      () => stranger.client.events.create(mass(admin.ministry.id, 'Outro lugar')),
      () => stranger.client.events.cancel(event.id),
    ]) {
      await expect(attempt()).rejects.toMatchObject(forbidden);
    }
    expect(stranger.ends()).toBe(0);
  });

  it('announces the end of a session the server closed', async () => {
    const admin = await coordinator();
    await admin.client.session.requestPasswordReset(admin.input.email);
    const [message] = await waitForMail(api, admin.input.email);
    await admin.client.session.resetPassword(resetTokenIn(message), 'senha-nova-bem-longa');

    await expect(admin.client.ministries.listMine()).rejects.toMatchObject({
      kind: 'unauthorized',
    });

    expect(admin.ends()).toBe(1);
  });
});
