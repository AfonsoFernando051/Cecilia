import { describe, expect, it } from 'vitest';
import { createHttpAdminApi } from './admin';
import { BASE_URL, fakeServer, user } from './fake-server';
import { createSender } from './http';

const managed = { ...user, isModerator: true };

const adminOf = (server: ReturnType<typeof fakeServer>) =>
  createHttpAdminApi(createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit'));

describe('http admin api', () => {
  it('searches in the body, so that names and emails stay out of the address', async () => {
    const server = fakeServer({
      'POST /admin/users/search': {
        status: 200,
        body: { items: [managed], page: 1, pageSize: 20, total: 1 },
      },
    });

    const found = await adminOf(server).searchUsers({ query: 'maria', page: 1, pageSize: 20 });

    expect(found).toEqual({ items: [managed], page: 1, pageSize: 20, total: 1 });
    expect(server.calls[0]?.body).toEqual({ query: 'maria', page: 1, pageSize: 20 });
  });

  it('sets one role of one account', async () => {
    const server = fakeServer({
      [`PUT /admin/users/${user.id}/roles/moderator`]: { status: 200, body: managed },
    });

    const changed = await adminOf(server).setRole(user.id, 'moderator', true);

    expect(changed).toEqual(managed);
    expect(server.calls[0]?.body).toEqual({ granted: true });
  });

  it('refuses an answer that does not say the roles', async () => {
    const server = fakeServer({
      [`PUT /admin/users/${user.id}/roles/admin`]: {
        status: 200,
        body: { id: user.id, displayName: 'x', email: 'x@x.test', isModerator: false },
      },
    });

    await expect(adminOf(server).setRole(user.id, 'admin', true)).rejects.toMatchObject({
      message: 'unexpected_response',
    });
  });
});
