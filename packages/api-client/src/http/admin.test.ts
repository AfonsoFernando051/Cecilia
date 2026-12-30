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

  describe('usage (BR57)', () => {
    const week = {
      startsOn: '2026-12-21',
      signUps: 2,
      firstEvents: 1,
      eventsCreated: 3,
      setlistsPublished: 2,
      activeMinistries: 1,
      invitationsCreated: 1,
      ministryEntries: null,
    };
    const report = { accounts: 9, ministries: 2, regularMinistries: 1, weeks: [week] };

    it('reads the counts, and the entries that were not recorded yet', async () => {
      const server = fakeServer({ 'GET /admin/usage': { status: 200, body: report } });

      expect(await adminOf(server).usage()).toEqual(report);
    });

    it('refuses a week without one of its counts', async () => {
      const incomplete = { ...week, eventsCreated: undefined };
      const server = fakeServer({
        'GET /admin/usage': { status: 200, body: { ...report, weeks: [incomplete] } },
      });

      await expect(adminOf(server).usage()).rejects.toMatchObject({
        message: 'unexpected_response',
      });
    });
  });

  describe('sign-up notices (BR85)', () => {
    it('reads and changes the choice of the administrator', async () => {
      const server = fakeServer({
        'GET /admin/signup-notices': { status: 200, body: { push: true, email: true } },
        'PUT /admin/signup-notices': { status: 200, body: { push: false, email: true } },
      });
      const api = adminOf(server);

      expect(await api.signupNotices()).toEqual({ push: true, email: true });
      expect(await api.changeSignupNotices({ push: false, email: true })).toEqual({
        push: false,
        email: true,
      });
      expect(server.calls[1]?.body).toEqual({ push: false, email: true });
    });

    it('refuses an answer without one of the choices', async () => {
      const server = fakeServer({
        'GET /admin/signup-notices': { status: 200, body: { push: true } },
      });

      await expect(adminOf(server).signupNotices()).rejects.toMatchObject({
        message: 'unexpected_response',
      });
    });
  });

  describe('link fill (ADR-032)', () => {
    const status = {
      available: { youtube: true, spotify: false },
      request: {
        id: '3f7b1c1e-0000-4000-8000-000000000001',
        requestedAt: '2026-12-11T12:00:00.000Z',
        state: 'open',
        filled: { youtube: 3, spotify: 0 },
        failed: 1,
        pausedUntil: { youtube: null, spotify: '2026-12-11T13:00:00.000Z' },
        completedAt: null,
      },
      remaining: {
        youtube: { withoutLink: 10, unsearched: 7 },
        spotify: { withoutLink: 12, unsearched: 12 },
      },
    };

    it('reads the progress', async () => {
      const server = fakeServer({ 'GET /admin/catalog/link-fill': { status: 200, body: status } });

      expect(await adminOf(server).linkFillStatus()).toEqual(status);
    });

    it('reads the status of a library that never had a request', async () => {
      const server = fakeServer({
        'GET /admin/catalog/link-fill': { status: 200, body: { ...status, request: null } },
      });

      expect((await adminOf(server).linkFillStatus()).request).toBeNull();
    });

    it('asks for the fill with a POST and no body', async () => {
      const server = fakeServer({ 'POST /admin/catalog/link-fill': { status: 202, body: status } });

      expect(await adminOf(server).requestLinkFill()).toEqual(status);
      expect(server.calls[0]?.body).toBeUndefined();
    });

    it('keeps the code of a refusal', async () => {
      const server = fakeServer({
        'POST /admin/catalog/link-fill': {
          status: 409,
          body: { statusCode: 409, message: 'link-fill-unavailable', error: 'Conflict' },
        },
      });

      await expect(adminOf(server).requestLinkFill()).rejects.toMatchObject({
        kind: 'conflict',
        message: 'link-fill-unavailable',
      });
    });

    it('refuses an answer with an unknown state or a missing service', async () => {
      const unknown = { ...status, request: { ...status.request, state: 'running' } };
      const missing = { ...status, remaining: { youtube: status.remaining.youtube } };
      for (const body of [unknown, missing]) {
        const server = fakeServer({ 'GET /admin/catalog/link-fill': { status: 200, body } });
        await expect(adminOf(server).linkFillStatus()).rejects.toMatchObject({
          message: 'unexpected_response',
        });
      }
    });
  });
});
