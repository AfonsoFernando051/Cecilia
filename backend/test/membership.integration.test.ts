import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import {
  errorMessage,
  ministryFixtures,
  roleNamed,
  type IssuedInvitation,
} from './ministry-fixtures';

let api: Harness;
const { account, createMinistry, detail, invite, issue, preview, accept, ministryWith } =
  ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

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
      createdAt: expect.any(String),
      // Não vence; os apps já instalados exigem uma data (ADR-047).
      expiresAt: '9999-12-31T23:59:59.000Z',
      code: expect.stringMatching(/^[\w-]{20,}$/),
    });
    const [listed] = (await detail(token, ministry.id)).invitations;
    expect(listed).toEqual({
      id: issued.id,
      ministryId: ministry.id,
      roleId,
      status: 'pending',
      createdAt: issued.createdAt,
      expiresAt: issued.expiresAt,
    });
    const stored = await api.database.query('SELECT * FROM invitations WHERE id = $1', [issued.id]);
    expect(JSON.stringify(stored.rows[0])).not.toContain(issued.code);
  });

  it('joins any number of people with the invited role, by the same link (BR13)', async () => {
    const admin = await account();
    const ministry = await createMinistry(admin.token);
    const roleId = roleNamed(await detail(admin.token, ministry.id), 'Músicos');
    const { code } = await issue(admin.token, ministry.id, roleId);
    const guests = await Promise.all([account(), account(), account(), account()]);

    const responses = await Promise.all(guests.map((guest) => accept(guest.token, code)));

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200]);
    const { members, invitations } = await detail(admin.token, ministry.id);
    expect(members).toHaveLength(5);
    for (const { userId } of guests) {
      expect(members).toContainEqual(expect.objectContaining({ userId, roleId, status: 'active' }));
    }
    expect(invitations).toMatchObject([{ status: 'pending' }]);
  });

  it('admits once who opens the link twice at the same time', async () => {
    const admin = await account();
    const ministry = await createMinistry(admin.token);
    const roleId = roleNamed(await detail(admin.token, ministry.id), 'Músicos');
    const { code } = await issue(admin.token, ministry.id, roleId);
    const guest = await account();

    const responses = await Promise.all([accept(guest.token, code), accept(guest.token, code)]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect((await detail(admin.token, ministry.id)).members).toHaveLength(2);
  });

  it('shows the ministry and the role of a link without joining (BR49)', async () => {
    const admin = await account();
    const ministry = await createMinistry(admin.token);
    const roleId = roleNamed(await detail(admin.token, ministry.id), 'Músicos');
    const { code } = await issue(admin.token, ministry.id, roleId);
    const guest = await account();

    const seen = await preview(guest.token, code);

    expect(seen.status).toBe(200);
    expect(await seen.json()).toEqual({ ministry, roleName: 'Músicos', alreadyMember: false });
    expect((await detail(admin.token, ministry.id)).members).toHaveLength(1);
    expect((await api.request(`/ministries/${ministry.id}`, guest.token)).status).toBe(403);
    expect(await (await preview(admin.token, code)).json()).toMatchObject({ alreadyMember: true });
    expect((await preview(guest.token, 'codigo-que-nao-existe-1234')).status).toBe(404);
    expect((await api.request('/invitations/preview', undefined, { body: { code } })).status).toBe(
      401,
    );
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
      for (const answer of [accept, preview]) {
        const response = await answer(guest.token, code);
        expect(response.status).toBe(409);
        expect(await errorMessage(response)).toBe(reason);
      }
    }
    expect((await accept(guest.token, 'codigo-que-nao-existe-1234')).status).toBe(404);
    expect((await detail(admin.token, ministry.id)).members).toHaveLength(1);
  });

  it('refuses to revoke a link twice, or an invitation used when it served once', async () => {
    const { admin, ministry, found, guest } = await ministryWith('Músicos');
    const revoke = (id: string) =>
      api.request(`/ministries/${ministry.id}/invitations/${id}/revoke`, admin.token, {
        method: 'POST',
      });
    const link = found.invitations[0]?.id ?? '';
    const used = await issue(admin.token, ministry.id, roleNamed(found, 'Músicos'));
    await api.database.query(
      `UPDATE invitations SET status = 'accepted', accepted_by = $2, accepted_at = now()
       WHERE id = $1`,
      [used.id, guest.userId],
    );
    expect((await revoke(link)).status).toBe(200);

    for (const [id, reason] of [
      [used.id, 'used'],
      [link, 'revoked'],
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

  it('brings back a removed member only by a link created after the removal', async () => {
    const { admin, guest, ministry, found, guestMemberId } = await ministryWith('Músicos');
    const old = await issue(admin.token, ministry.id, roleNamed(found, 'Músicos'));
    await api.request(`/ministries/${ministry.id}/members/${guestMemberId}`, admin.token, {
      method: 'PATCH',
      body: { status: 'revoked' },
    });
    const roleId = roleNamed(found, 'Coordenação');
    const issued = await issue(admin.token, ministry.id, roleId);

    const refused = await accept(guest.token, old.code);
    expect(refused.status).toBe(409);
    expect(await errorMessage(refused)).toBe('left');
    expect((await accept(guest.token, issued.code)).status).toBe(200);
    // De volta, é membro como os outros: o link antigo já não o recusa.
    expect((await accept(guest.token, old.code)).status).toBe(200);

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

  describe('leaving on one’s own (BR87)', () => {
    const leave = (token: string | undefined, ministryId: string) =>
      api.request(`/ministries/${ministryId}/leave`, token, { method: 'POST' });

    it('lets a member without any permission leave, and then sees nothing', async () => {
      const { admin, guest, ministry } = await ministryWith('Músicos');

      const left = await leave(guest.token, ministry.id);

      expect(left.status).toBe(204);
      expect(await left.text()).toBe('');
      expect((await api.request(`/ministries/${ministry.id}`, guest.token)).status).toBe(403);
      const mine = (await (await api.request('/ministries', guest.token)).json()) as Array<{
        ministry: { id: string };
      }>;
      expect(mine.map((entry) => entry.ministry.id)).not.toContain(ministry.id);
      expect((await detail(admin.token, ministry.id)).members).toContainEqual(
        expect.objectContaining({ userId: guest.userId, status: 'revoked' }),
      );
    });

    it('comes back only by a link created after leaving (BR13)', async () => {
      const { admin, guest, ministry, found } = await ministryWith('Músicos');
      const musicians = roleNamed(found, 'Músicos');
      const before = await issue(admin.token, ministry.id, musicians);
      expect((await leave(guest.token, ministry.id)).status).toBe(204);

      const old = await accept(guest.token, before.code);
      const after = await issue(admin.token, ministry.id, musicians);

      expect([old.status, await errorMessage(old)]).toEqual([409, 'left']);
      expect((await accept(guest.token, after.code)).status).toBe(200);
    });

    it('keeps the last administrator (BR02)', async () => {
      const { admin, ministry } = await ministryWith('Músicos');

      const refused = await leave(admin.token, ministry.id);

      expect([refused.status, await errorMessage(refused)]).toEqual([409, 'last-admin']);
      expect((await api.request(`/ministries/${ministry.id}`, admin.token)).status).toBe(200);
    });

    it('lets only one of the two administrators who leave at the same time go', async () => {
      const { admin, guest, ministry } = await ministryWith('Coordenação');

      const answers = await Promise.all([
        leave(admin.token, ministry.id),
        leave(guest.token, ministry.id),
      ]);

      expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
    });

    it('needs a session and taking part in the ministry', async () => {
      const { ministry } = await ministryWith('Músicos');
      const stranger = await account();

      expect((await leave(undefined, ministry.id)).status).toBe(401);
      expect((await leave(stranger.token, ministry.id)).status).toBe(403);
      expect((await leave(stranger.token, randomUUID())).status).toBe(404);
    });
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
