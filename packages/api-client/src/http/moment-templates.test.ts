import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpMomentTemplatesApi } from './moment-templates';

const content = { name: 'Retiro curto', description: '', moments: ['Acolhida', 'Envio'] };
const template = {
  id: 't1',
  type: 'retreat' as const,
  ...content,
  revision: 1,
  updatedAt: '2026-12-30T12:00:00.000Z',
};
const setup = (routes: Parameters<typeof fakeServer>[0]) => {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpMomentTemplatesApi(send) };
};

describe('the moment templates over HTTP (BR73)', () => {
  it('lists, creates, saves and removes them', async () => {
    const { server, api } = setup({
      'GET /moment-templates': { status: 200, body: [template] },
      'POST /moment-templates': { status: 201, body: template },
      'PUT /moment-templates/t1': { status: 200, body: { ...template, revision: 2 } },
      'DELETE /moment-templates/t1': { status: 204 },
    });

    expect(await api.list()).toEqual([template]);
    expect(await api.create({ type: 'retreat', ...content })).toEqual(template);
    expect((await api.save('t1', { ...content, revision: 1 })).revision).toBe(2);
    await expect(api.remove('t1')).resolves.toBeUndefined();

    expect(server.calls[1]?.body).toEqual({ type: 'retreat', ...content });
    expect(server.calls[2]?.body).toEqual({ ...content, revision: 1 });
  });

  it('leaves out a template of a type this version does not know', async () => {
    const { api } = setup({
      'GET /moment-templates': { status: 200, body: [{ ...template, type: 'vigil' }, template] },
    });

    expect(await api.list()).toEqual([template]);
  });

  it('reads how each one is shared, and sends, cancels and stops (BR78)', async () => {
    const sharing = { published: true, review: 'rejected' as const, reason: 'Repetido' };
    const { server, api } = setup({
      'GET /moment-templates': { status: 200, body: [{ ...template, sharing }] },
      'POST /moment-templates/t1/submission': { status: 204 },
      'DELETE /moment-templates/t1/submission': { status: 204 },
      'DELETE /moment-templates/t1/publication': { status: 204 },
    });

    expect(await api.list()).toEqual([{ ...template, sharing }]);
    await api.submit('t1');
    await api.cancelSubmission('t1');
    await api.stopSharing('t1');

    expect(server.calls).toHaveLength(4);
  });

  it('lists the public ones, without the types it does not know (BR78)', async () => {
    const shared = { id: 's1', type: 'retreat' as const, ...content };
    const { api } = setup({
      'GET /moment-templates?scope=public': {
        status: 200,
        body: [shared, { ...shared, type: 'vigil' }],
      },
    });

    expect(await api.listPublic()).toEqual([shared]);
  });
});
