import type { MinistryDetail } from '@missa/api-client';
import type { Invitation, Ministry } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

type IssuedInvitation = Invitation & { readonly code: string };

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

/** Conta nova com sessão; cada teste usa as suas para não depender de ordem. */
async function account() {
  const token = await api.signToken(`account-${randomUUID()}`);
  const me = (await (await api.request('/me', token)).json()) as { id: string };
  return { token, userId: me.id };
}

async function createMinistry(token: string): Promise<Ministry> {
  const response = await api.request('/ministries', token, {
    body: { name: 'Coro de teste', community: '' },
  });
  return (await response.json()) as Ministry;
}

async function detail(token: string, ministryId: string): Promise<MinistryDetail> {
  const response = await api.request(`/ministries/${ministryId}`, token);
  expect(response.status).toBe(200);
  return (await response.json()) as MinistryDetail;
}

const roleNamed = (found: MinistryDetail, name: string) => {
  const role = found.roles.find((candidate) => candidate.name === name);
  if (!role) throw new Error(`Papel ausente: ${name}`);
  return role.id;
};

const invite = (token: string, ministryId: string, roleId: string) =>
  api.request(`/ministries/${ministryId}/invitations`, token, { body: { roleId } });

const accept = (token: string, code: string) =>
  api.request('/invitations/accept', token, { body: { code } });

/** Ministério com a coordenação e mais uma pessoa que entrou por convite. */
async function ministryWith(roleName: string) {
  const admin = await account();
  const ministry = await createMinistry(admin.token);
  const roleId = roleNamed(await detail(admin.token, ministry.id), roleName);
  const issued = (await (
    await invite(admin.token, ministry.id, roleId)
  ).json()) as IssuedInvitation;
  const guest = await account();
  expect((await accept(guest.token, issued.code)).status).toBe(200);
  const found = await detail(admin.token, ministry.id);
  const member = (userId: string) => {
    const match = found.members.find((candidate) => candidate.userId === userId);
    if (!match) throw new Error('Membro ausente');
    return match.id;
  };
  return {
    admin,
    guest,
    ministry,
    found,
    adminMemberId: member(admin.userId),
    guestMemberId: member(guest.userId),
  };
}

const errorMessage = async (response: Response) =>
  ((await response.json()) as { message: string }).message;

describe('ministry details', () => {
  it('describes members, roles and what the viewer may do', async () => {
    const { token, userId } = await account();
    const ministry = await createMinistry(token);

    const found = await detail(token, ministry.id);

    expect(found.ministry).toEqual(ministry);
    expect(found.members).toEqual([
      {
        id: expect.any(String),
        userId,
        displayName: 'Pessoa teste',
        roleId: roleNamed(found, 'Coordenação'),
        status: 'active',
      },
    ]);
    expect(found.roles.map((role) => [role.name, role.capabilities])).toEqual([
      ['Coordenação', ['manage_members', 'manage_events', 'manage_setlists', 'publish_setlists']],
      ['Músicos', []],
    ]);
    expect(found.invitations).toEqual([]);
    expect(found.myCapabilities).toHaveLength(4);
  });

  it('hides invitations from members who cannot manage members', async () => {
    const { guest, ministry } = await ministryWith('Músicos');

    const found = await detail(guest.token, ministry.id);

    expect(found.invitations).toEqual([]);
    expect(found.myCapabilities).toEqual([]);
  });

  it('refuses non-members and unknown or malformed identifiers', async () => {
    const { token } = await account();
    const other = await account();
    const ministry = await createMinistry(token);

    expect((await api.request(`/ministries/${ministry.id}`, other.token)).status).toBe(403);
    expect((await api.request(`/ministries/${randomUUID()}`, token)).status).toBe(404);
    expect((await api.request('/ministries/nao-e-uuid', token)).status).toBe(400);
    expect((await api.request(`/ministries/${ministry.id}`)).status).toBe(401);
  });
});

describe('invitations', () => {
  it('shows the code only once and stores only its hash (BR13)', async () => {
    const { token } = await account();
    const ministry = await createMinistry(token);
    const roleId = roleNamed(await detail(token, ministry.id), 'Músicos');

    const response = await invite(token, ministry.id, roleId);

    expect(response.status).toBe(201);
    const issued = (await response.json()) as IssuedInvitation;
    expect(issued).toEqual({
      id: expect.any(String),
      ministryId: ministry.id,
      roleId,
      status: 'pending',
      expiresAt: expect.any(String),
      code: expect.stringMatching(/^[\w-]{20,}$/),
    });
    const days = (Date.parse(issued.expiresAt) - Date.now()) / 86_400_000;
    expect(Math.round(days)).toBe(7);
    const [listed] = (await detail(token, ministry.id)).invitations;
    expect(listed).toEqual({
      id: issued.id,
      ministryId: ministry.id,
      roleId,
      status: 'pending',
      expiresAt: issued.expiresAt,
    });
    const stored = await api.database.query('SELECT * FROM invitations WHERE id = $1', [issued.id]);
    expect(JSON.stringify(stored.rows[0])).not.toContain(issued.code);
  });

  it('joins with the invited role, exactly once', async () => {
    const { admin, guest, ministry, found } = await ministryWith('Músicos');
    const late = await account();
    const used = await api.database.query<{ id: string }>(
      'SELECT id FROM invitations WHERE ministry_id = $1',
      [ministry.id],
    );

    expect(found.members).toHaveLength(2);
    expect(found.members.find((m) => m.userId === guest.userId)?.roleId).toBe(
      roleNamed(found, 'Músicos'),
    );
    expect(used.rowCount).toBe(1);
    expect((await detail(admin.token, ministry.id)).invitations[0]?.status).toBe('accepted');
    const roleId = roleNamed(found, 'Músicos');
    const issued = (await (
      await invite(admin.token, ministry.id, roleId)
    ).json()) as IssuedInvitation;
    expect((await accept(late.token, issued.code)).status).toBe(200);
    const again = await accept((await account()).token, issued.code);
    expect(again.status).toBe(409);
    expect(await errorMessage(again)).toBe('used');
  });

  it('lets only one of several simultaneous accounts use a code', async () => {
    const admin = await account();
    const ministry = await createMinistry(admin.token);
    const roleId = roleNamed(await detail(admin.token, ministry.id), 'Músicos');
    const issued = (await (
      await invite(admin.token, ministry.id, roleId)
    ).json()) as IssuedInvitation;
    const guests = await Promise.all([account(), account(), account(), account()]);

    const responses = await Promise.all(guests.map((guest) => accept(guest.token, issued.code)));

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409, 409, 409]);
    expect((await detail(admin.token, ministry.id)).members).toHaveLength(2);
  });

  it('refuses expired, revoked and unknown codes', async () => {
    const admin = await account();
    const ministry = await createMinistry(admin.token);
    const roleId = roleNamed(await detail(admin.token, ministry.id), 'Músicos');
    const issue = async () =>
      (await (await invite(admin.token, ministry.id, roleId)).json()) as IssuedInvitation;
    const expired = await issue();
    await api.database.query(
      "UPDATE invitations SET expires_at = now() - interval '1 second' WHERE id = $1",
      [expired.id],
    );
    const revoked = await issue();
    const revocation = await api.request(
      `/ministries/${ministry.id}/invitations/${revoked.id}/revoke`,
      admin.token,
      { method: 'POST' },
    );
    expect(revocation.status).toBe(200);
    expect(await revocation.json()).toMatchObject({ id: revoked.id, status: 'revoked' });
    const guest = await account();

    for (const [code, reason] of [
      [expired.code, 'expired'],
      [revoked.code, 'revoked'],
    ] as const) {
      const response = await accept(guest.token, code);
      expect(response.status).toBe(409);
      expect(await errorMessage(response)).toBe(reason);
    }
    expect((await accept(guest.token, 'codigo-que-nao-existe-1234')).status).toBe(404);
    expect((await detail(admin.token, ministry.id)).members).toHaveLength(1);
  });

  it('refuses to revoke an invitation already used or revoked', async () => {
    const { admin, ministry, found } = await ministryWith('Músicos');
    const revoke = (id: string) =>
      api.request(`/ministries/${ministry.id}/invitations/${id}/revoke`, admin.token, {
        method: 'POST',
      });
    const used = found.invitations[0]?.id ?? '';
    const issued = (await (
      await invite(admin.token, ministry.id, roleNamed(found, 'Músicos'))
    ).json()) as IssuedInvitation;
    expect((await revoke(issued.id)).status).toBe(200);

    for (const [id, reason] of [
      [used, 'used'],
      [issued.id, 'revoked'],
    ] as const) {
      const response = await revoke(id);
      expect(response.status).toBe(409);
      expect(await errorMessage(response)).toBe(reason);
    }
  });

  it('keeps an already active member in their role', async () => {
    const { admin, ministry, found } = await ministryWith('Músicos');
    const roleId = roleNamed(found, 'Músicos');
    const issued = (await (
      await invite(admin.token, ministry.id, roleId)
    ).json()) as IssuedInvitation;

    expect((await accept(admin.token, issued.code)).status).toBe(200);

    const after = await detail(admin.token, ministry.id);
    expect(after.members.find((m) => m.userId === admin.userId)?.roleId).toBe(
      roleNamed(after, 'Coordenação'),
    );
    expect(after.members).toHaveLength(2);
  });

  it('brings back a removed member with the invited role', async () => {
    const { admin, guest, ministry, found, guestMemberId } = await ministryWith('Músicos');
    await api.request(`/ministries/${ministry.id}/members/${guestMemberId}`, admin.token, {
      method: 'PATCH',
      body: { status: 'revoked' },
    });
    const roleId = roleNamed(found, 'Coordenação');
    const issued = (await (
      await invite(admin.token, ministry.id, roleId)
    ).json()) as IssuedInvitation;

    expect((await accept(guest.token, issued.code)).status).toBe(200);

    expect((await detail(guest.token, ministry.id)).myCapabilities).toContain('manage_members');
  });
});

describe('membership changes', () => {
  it('assigns a role and changes what a role may do', async () => {
    const { admin, guest, ministry, found, guestMemberId } = await ministryWith('Músicos');
    const musicians = roleNamed(found, 'Músicos');

    const granted = await api.request(
      `/ministries/${ministry.id}/roles/${musicians}/capabilities`,
      admin.token,
      { method: 'PUT', body: { capabilities: ['manage_setlists'] } },
    );
    expect(granted.status).toBe(200);
    expect((await detail(guest.token, ministry.id)).myCapabilities).toEqual(['manage_setlists']);

    const promoted = await api.request(
      `/ministries/${ministry.id}/members/${guestMemberId}`,
      admin.token,
      { method: 'PATCH', body: { roleId: roleNamed(found, 'Coordenação') } },
    );
    expect(promoted.status).toBe(200);
    expect((await detail(guest.token, ministry.id)).myCapabilities).toHaveLength(4);
  });

  it('removes access when a member is removed', async () => {
    const { admin, guest, ministry, guestMemberId } = await ministryWith('Músicos');

    const removed = await api.request(
      `/ministries/${ministry.id}/members/${guestMemberId}`,
      admin.token,
      { method: 'PATCH', body: { status: 'revoked' } },
    );

    expect(removed.status).toBe(200);
    expect((await api.request(`/ministries/${ministry.id}`, guest.token)).status).toBe(403);
  });

  it('lets an administrator leave when another remains, answering without private data', async () => {
    const { admin, guest, ministry, adminMemberId } = await ministryWith('Coordenação');

    const left = await api.request(
      `/ministries/${ministry.id}/members/${adminMemberId}`,
      admin.token,
      { method: 'PATCH', body: { status: 'revoked' } },
    );

    expect(left.status).toBe(200);
    expect(await left.json()).toMatchObject({ myCapabilities: [], invitations: [] });
    expect((await api.request(`/ministries/${ministry.id}`, admin.token)).status).toBe(403);
    expect((await detail(guest.token, ministry.id)).myCapabilities).toContain('manage_members');
  });

  it('keeps at least one administrator (BR02)', async () => {
    const { admin, ministry, found, adminMemberId } = await ministryWith('Músicos');
    const path = `/ministries/${ministry.id}/members/${adminMemberId}`;

    const leaving = await api.request(path, admin.token, {
      method: 'PATCH',
      body: { status: 'revoked' },
    });
    const demotion = await api.request(path, admin.token, {
      method: 'PATCH',
      body: { roleId: roleNamed(found, 'Músicos') },
    });
    const stripped = await api.request(
      `/ministries/${ministry.id}/roles/${roleNamed(found, 'Coordenação')}/capabilities`,
      admin.token,
      { method: 'PUT', body: { capabilities: ['manage_events'] } },
    );

    for (const response of [leaving, demotion, stripped]) {
      expect(response.status).toBe(409);
      expect(await errorMessage(response)).toBe('last-admin');
    }
    expect((await detail(admin.token, ministry.id)).myCapabilities).toContain('manage_members');
  });

  it('does not let two administrators remove each other at the same time', async () => {
    const { admin, guest, ministry, adminMemberId, guestMemberId } =
      await ministryWith('Coordenação');
    const remove = (token: string, memberId: string) =>
      api.request(`/ministries/${ministry.id}/members/${memberId}`, token, {
        method: 'PATCH',
        body: { status: 'revoked' },
      });

    const responses = await Promise.all([
      remove(admin.token, guestMemberId),
      remove(guest.token, adminMemberId),
    ]);

    // Quem chega depois já não é membro (403) ou deixaria o ministério sem ninguém (409).
    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    const remaining = await api.database.query(
      "SELECT id FROM ministry_members WHERE ministry_id = $1 AND status = 'active'",
      [ministry.id],
    );
    expect(remaining.rowCount).toBe(1);
  });

  it('denies every change to members without manage_members', async () => {
    const { guest, ministry, found, adminMemberId } = await ministryWith('Músicos');
    const musicians = roleNamed(found, 'Músicos');

    const attempts = await Promise.all([
      invite(guest.token, ministry.id, musicians),
      api.request(`/ministries/${ministry.id}/members/${adminMemberId}`, guest.token, {
        method: 'PATCH',
        body: { status: 'revoked' },
      }),
      api.request(`/ministries/${ministry.id}/roles/${musicians}/capabilities`, guest.token, {
        method: 'PUT',
        body: { capabilities: ['manage_members'] },
      }),
      api.request(`/ministries/${ministry.id}/invitations/${randomUUID()}/revoke`, guest.token, {
        method: 'POST',
      }),
    ]);

    expect(attempts.map((response) => response.status)).toEqual([403, 403, 403, 403]);
  });

  it('never reaches members, roles or invitations of another ministry', async () => {
    const mine = await ministryWith('Músicos');
    const theirs = await ministryWith('Músicos');
    const theirRole = roleNamed(theirs.found, 'Músicos');
    const theirInvitation = theirs.found.invitations[0];

    const attempts = await Promise.all([
      invite(mine.admin.token, mine.ministry.id, theirRole),
      api.request(
        `/ministries/${mine.ministry.id}/members/${theirs.guestMemberId}`,
        mine.admin.token,
        {
          method: 'PATCH',
          body: { status: 'revoked' },
        },
      ),
      api.request(
        `/ministries/${mine.ministry.id}/members/${mine.guestMemberId}`,
        mine.admin.token,
        {
          method: 'PATCH',
          body: { roleId: theirRole },
        },
      ),
      api.request(
        `/ministries/${mine.ministry.id}/invitations/${theirInvitation?.id}/revoke`,
        mine.admin.token,
        { method: 'POST' },
      ),
    ]);

    expect(attempts.map((response) => response.status)).toEqual([404, 404, 404, 404]);
    expect((await detail(theirs.admin.token, theirs.ministry.id)).members).toHaveLength(2);
  });

  it('validates the requested change', async () => {
    const { admin, ministry, guestMemberId, found } = await ministryWith('Músicos');
    const member = `/ministries/${ministry.id}/members/${guestMemberId}`;
    const musicians = roleNamed(found, 'Músicos');

    for (const body of [{}, { status: 'active' }, { roleId: musicians, status: 'revoked' }]) {
      const response = await api.request(member, admin.token, { method: 'PATCH', body });
      expect(response.status).toBe(400);
    }
    const capabilities = await api.request(
      `/ministries/${ministry.id}/roles/${musicians}/capabilities`,
      admin.token,
      { method: 'PUT', body: { capabilities: ['moderate_catalog'] } },
    );
    expect(capabilities.status).toBe(400);
    expect((await invite(admin.token, ministry.id, 'x')).status).toBe(400);
  });
});
