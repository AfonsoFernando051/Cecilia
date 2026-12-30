import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const input = {
  type: 'retreat',
  name: ' Retiro  curto ',
  description: '',
  moments: ['Acolhida', 'Envio'],
} as const;

let mock: MockApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(MOCK_IDS.users.ana);
});

describe('the moment templates of the simulated server (BR73)', () => {
  it('follows the rules of the real one', async () => {
    const { momentTemplates } = mock.client;
    const created = await momentTemplates.create(input);
    expect(created).toMatchObject({ name: 'Retiro curto', revision: 1 });

    const change = { name: 'Outro', description: '', moments: ['Envio'], revision: 1 };
    expect(await momentTemplates.save(created.id, change)).toMatchObject({ revision: 2 });
    await expect(momentTemplates.save(created.id, change)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'stale-template',
    });
    await expect(momentTemplates.create({ ...input, moments: [] })).rejects.toMatchObject({
      kind: 'validation',
      message: 'invalid-template-moments',
    });

    await mock.controls.signInAs(MOCK_IDS.users.bruno);
    expect(await momentTemplates.list()).toEqual([]);
    await expect(momentTemplates.remove(created.id)).rejects.toMatchObject({ kind: 'not_found' });

    await mock.controls.signInAs(MOCK_IDS.users.ana);
    await momentTemplates.remove(created.id);
    expect(await momentTemplates.list()).toEqual([]);
  });

  it('refuses the one above the limit of the account', async () => {
    for (let n = 0; n < 50; n++) await mock.client.momentTemplates.create(input);

    await expect(mock.client.momentTemplates.create(input)).rejects.toMatchObject({
      message: 'template-limit',
    });
  });

  it('gives its moments to a rehearsal, and publishes the kind of moments (BR76)', async () => {
    const { setlists } = mock.client;
    const { rehearsal } = MOCK_IDS.events;
    const { draftVersion } = await setlists.get(rehearsal);
    const draft = { items: [], momentsType: 'mass', moments: ['final', 'entrance'] } as const;

    const saved = await setlists.saveDraft(rehearsal, draft, draftVersion);

    expect(saved.draft).toEqual({ ...draft, moments: ['entrance', 'final'] });
    await expect(
      setlists.saveDraft(rehearsal, { ...draft, moments: ['Entrada'] }, draftVersion + 1),
    ).rejects.toMatchObject({ message: 'unknown-moment' });
  });
});
