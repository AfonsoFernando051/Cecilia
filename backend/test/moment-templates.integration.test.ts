/** Templates de momentos da conta (BR73), da rota ao banco. */
import type { MomentTemplate } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MomentTemplates } from '../src/moment-templates';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';

let api: Harness;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const body = {
  type: 'wedding',
  name: 'Casamento de exemplo',
  description: '',
  moments: ['Momento um', 'Momento dois'],
};
const create = (token: string, change: Record<string, unknown> = {}) =>
  api.request('/moment-templates', token, { body: { ...body, ...change } });
const created = async (token: string) => {
  const response = await create(token);
  expect(response.status).toBe(201);
  return (await response.json()) as MomentTemplate;
};
const save = (token: string, id: string, revision: number, change: Record<string, unknown> = {}) =>
  api.request(`/moment-templates/${id}`, token, {
    method: 'PUT',
    body: { name: body.name, description: '', moments: body.moments, revision, ...change },
  });
const list = async (token: string) =>
  (await (await api.request('/moment-templates', token)).json()) as MomentTemplate[];

describe('the moment templates of an account (BR73)', () => {
  it('creates, lists, changes and removes one', async () => {
    const ana = await account();
    const template = await created(ana.token);
    const sharing = { published: false, review: 'none', reason: null };
    expect(await list(ana.token)).toEqual([{ ...template, sharing }]);
    expect(template).toMatchObject({ ...body, revision: 1 });

    const response = await save(ana.token, template.id, 1, { moments: ['Momento dois'] });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ moments: ['Momento dois'], revision: 2 });
    const stale = await save(ana.token, template.id, 1);
    expect(stale.status).toBe(409);
    expect(await errorMessage(stale)).toBe('stale-template');

    const removed = await api.request(`/moment-templates/${template.id}`, ana.token, {
      method: 'DELETE',
    });
    expect(removed.status).toBe(204);
    expect(await list(ana.token)).toEqual([]);
  });

  it('keeps a template of mass moments in the order of the rite', async () => {
    const ana = await account();

    const response = await create(ana.token, { type: 'mass', moments: ['final', 'entrance'] });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ type: 'mass', moments: ['entrance', 'final'] });
  });

  it('is out of reach for other accounts and for who has none', async () => {
    const [ana, bruno] = [await account(), await account()];
    const template = await created(ana.token);

    expect(await list(bruno.token)).toEqual([]);
    expect((await save(bruno.token, template.id, 1)).status).toBe(404);
    const removal = await api.request(`/moment-templates/${template.id}`, bruno.token, {
      method: 'DELETE',
    });
    expect(removal.status).toBe(404);
    expect((await save(ana.token, randomUUID(), 1)).status).toBe(404);
    expect((await api.request('/moment-templates')).status).toBe(401);
    expect(await list(ana.token)).toHaveLength(1);
  });

  it.each([
    ['a type without templates', { type: 'novena' }],
    ['a mass template with a moment outside the rite', { type: 'mass' }],
    ['a blank name', { name: ' ' }],
    ['no moments', { moments: [] }],
    ['repeated moments', { moments: ['Momento', 'momento '] }],
    ['an unknown field', { ownerId: randomUUID() }],
  ])('refuses %s', async (_, change) => {
    const ana = await account();

    expect((await create(ana.token, change)).status).toBe(400);
    expect(await list(ana.token)).toEqual([]);
  });

  it('holds the limit when two creations arrive together', async () => {
    const ana = await account();
    for (let n = 0; n < 49; n++) await created(ana.token);

    const responses = await Promise.all([create(ana.token), create(ana.token)]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 400]);
    expect(await list(ana.token)).toHaveLength(50);
  });

  it('leaves with the account', async () => {
    const [ana, bruno] = [await account(), await account()];
    await created(ana.token);
    await created(bruno.token);

    await api.get(MomentTemplates).eraseOf(ana.userId);

    expect(await list(ana.token)).toEqual([]);
    expect(await list(bruno.token)).toHaveLength(1);
  });
});
