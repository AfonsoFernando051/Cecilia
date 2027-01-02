import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpMinistriesApi } from './ministries';

const ministry = { id: 'm1', name: 'Coro de teste', kind: 'group' };
const role = { id: 'r1', name: 'Coordenação', capabilities: ['manage_members', 'manage_events'] };
const member = {
  id: 'mb1',
  userId: 'u1',
  displayName: 'Pessoa Teste',
  roleId: 'r1',
  status: 'active',
};
const invitation = {
  id: 'i1',
  ministryId: 'm1',
  roleId: 'r1',
  status: 'pending',
  createdAt: '2027-01-03T12:00:00.000Z',
  expiresAt: '2027-01-10T12:00:00.000Z',
};
const summary = {
  ministry,
  roleName: 'Coordenação',
  capabilities: role.capabilities,
  memberCount: 2,
};
const detail = {
  ministry,
  members: [member],
  roles: [role],
  invitations: [invitation],
  myCapabilities: ['manage_members'],
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpMinistriesApi(send) };
}

describe('ministries over HTTP', () => {
  it('lists mine and reads one of them', async () => {
    const { api } = setup({
      'GET /ministries': { status: 200, body: [summary] },
      'GET /ministries/m1': { status: 200, body: detail },
    });

    await expect(api.listMine()).resolves.toEqual([summary]);
    await expect(api.get('m1')).resolves.toEqual(detail);
  });

  it('still opens the ministry when the API went back to the version without the creation date', async () => {
    const old = { ...invitation, createdAt: undefined };
    const { api } = setup({
      'GET /ministries/m1': { status: 200, body: { ...detail, invitations: [old] } },
    });

    // Naquela versão, todo convite vencia sete dias depois de criado.
    await expect(api.get('m1')).resolves.toEqual(detail);
  });

  it('creates a ministry sending only its name', async () => {
    const { api, server } = setup({ 'POST /ministries': { status: 201, body: ministry } });
    const form = { name: 'Coro de teste', extra: 'sobra' };

    await expect(api.create(form)).resolves.toEqual(ministry);

    expect(server.calls[0]?.body).toEqual({ name: 'Coro de teste' });
  });

  it('opens the personal space of the account', async () => {
    const space = { id: 'p1', name: 'Meu espaço', kind: 'personal' };
    const { api, server } = setup({ 'PUT /me/personal-space': { status: 200, body: space } });

    await expect(api.openPersonalSpace()).resolves.toEqual(space);

    expect(server.calls[0]?.body).toBeUndefined();
  });

  it('changes the role of a member, removes one and sets the capabilities of a role', async () => {
    const ok = { status: 200, body: detail };
    const { api, server } = setup({
      'PATCH /ministries/m1/members/mb1': ok,
      'PUT /ministries/m1/roles/r1/capabilities': ok,
    });

    await api.applyChange('m1', { kind: 'assign-role', memberId: 'mb1', roleId: 'r1' });
    await api.applyChange('m1', { kind: 'revoke-member', memberId: 'mb1' });
    await expect(
      api.applyChange('m1', {
        kind: 'set-role-capabilities',
        roleId: 'r1',
        capabilities: ['manage_events'],
      }),
    ).resolves.toEqual(detail);

    expect(server.calls.map((call) => call.body)).toEqual([
      { roleId: 'r1' },
      { status: 'revoked' },
      { capabilities: ['manage_events'] },
    ]);
  });

  it('leaves the ministry, which answers without a body', async () => {
    const { api, server } = setup({ 'POST /ministries/m1/leave': { status: 204 } });

    await expect(api.leave('m1')).resolves.toBeUndefined();

    expect(server.calls[0]?.body).toBeUndefined();
  });

  it('issues, revokes and accepts invitations', async () => {
    const issued = { ...invitation, code: 'codigo-de-uso-unico' };
    const { api, server } = setup({
      'POST /ministries/m1/invitations': { status: 201, body: issued },
      'POST /ministries/m1/invitations/i1/revoke': {
        status: 200,
        body: { ...invitation, status: 'revoked' },
      },
      'POST /invitations/accept': { status: 200, body: ministry },
    });

    await expect(api.createInvitation('m1', 'r1')).resolves.toEqual(issued);
    await expect(api.revokeInvitation('m1', 'i1')).resolves.toMatchObject({ status: 'revoked' });
    await expect(api.acceptInvitation('codigo-de-uso-unico')).resolves.toEqual(ministry);

    expect(server.calls[0]?.body).toEqual({ roleId: 'r1' });
    expect(server.calls[2]?.body).toEqual({ code: 'codigo-de-uso-unico' });
  });

  it('reads the link with no deadline, which the API sends as the last day of 9999', async () => {
    const link = { ...invitation, expiresAt: '9999-12-31T23:59:59.000Z' };
    const { api } = setup({
      'GET /ministries/m1': { status: 200, body: { ...detail, invitations: [link, invitation] } },
      'POST /ministries/m1/invitations': { status: 201, body: { ...link, code: 'codigo' } },
    });

    const { invitations } = await api.get('m1');

    expect(invitations.map(({ expiresAt }) => expiresAt)).toEqual([null, invitation.expiresAt]);
    await expect(api.createInvitation('m1', 'r1')).resolves.toMatchObject({ expiresAt: null });
  });

  it('previews an invitation with the code in the body, never in the address (BR49)', async () => {
    const preview = { ministry, roleName: 'Músicos', alreadyMember: false };
    const { api, server } = setup({
      'POST /invitations/preview': { status: 200, body: preview },
    });

    await expect(api.previewInvitation('codigo')).resolves.toEqual(preview);
    expect(server.calls[0]?.body).toEqual({ code: 'codigo' });
  });

  it('keeps the identifiers inside their segment of the path', async () => {
    const { api, server } = setup({
      'GET /ministries/a%2F..%2Fb': { status: 404 },
    });

    await expect(api.get('a/../b')).rejects.toMatchObject({ kind: 'not_found' });
    expect(server.calls).toHaveLength(1);
  });

  it.each([
    [403, 'forbidden', 'Forbidden'],
    [404, 'not_found', 'Not Found'],
    [409, 'conflict', 'last-admin'],
  ])('turns status %i into the %s error with the code of the API', async (status, kind, code) => {
    const { api } = setup({ 'GET /ministries/m1': { status, body: { message: code } } });

    await expect(api.get('m1')).rejects.toMatchObject({ kind, message: code });
  });

  it.each([
    ['a list that is not a list', { items: [] }],
    ['an unknown capability', [{ ...summary, capabilities: ['everything'] }]],
    ['a ministry without name', [{ ...summary, ministry: { id: 'm1' } }]],
    ['a count that is not a number', [{ ...summary, memberCount: '2' }]],
  ])('refuses an answer with %s', async (_, body) => {
    const { api } = setup({ 'GET /ministries': { status: 200, body } });

    await expect(api.listMine()).rejects.toMatchObject({
      kind: 'server',
      message: 'unexpected_response',
    });
  });
});
