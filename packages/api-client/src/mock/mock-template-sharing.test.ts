import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const input = {
  type: 'retreat',
  name: 'Retiro curto',
  description: '',
  moments: ['Acolhida', 'Envio'],
} as const;
const { ana, bruno, carla } = MOCK_IDS.users;

let mock: MockApiClient;
const templates = () => mock.client.momentTemplates;
const sharing = async () => (await templates().list())[0]?.sharing;
const desk = () => mock.client.moderation.templates();
const submissionId = async () => (await desk()).submissions[0]?.template.id ?? '';

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(ana);
});

describe('sharing moment templates on the simulated server (BR78)', () => {
  it('goes from the author to everyone through the moderation', async () => {
    const { id } = await templates().create(input);
    expect(await sharing()).toEqual({ published: false, review: 'none', reason: null });
    await templates().submit(id);
    expect(await sharing()).toMatchObject({ review: 'pending' });
    await expect(templates().submit(id)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'template-in-review',
    });
    expect(await templates().listPublic()).toEqual([]);

    await mock.controls.signInAs(carla);
    expect((await desk()).submissions).toMatchObject([
      { authorName: 'Ana Ribeiro', ownSubmission: false, published: null },
    ]);
    await mock.client.moderation.reviewTemplate(await submissionId(), { kind: 'approve' });
    expect((await desk()).history).toMatchObject([
      { action: 'template-approved', templateName: 'Retiro curto' },
    ]);

    await mock.controls.signInAs(bruno);
    expect(await templates().listPublic()).toMatchObject([{ name: 'Retiro curto' }]);
  });

  it('keeps the public copy while the update waits, and after it is refused', async () => {
    const { id } = await templates().create(input);
    await templates().submit(id);
    await mock.controls.signInAs(carla);
    await mock.client.moderation.reviewTemplate(await submissionId(), { kind: 'approve' });
    await mock.controls.signInAs(ana);
    await expect(templates().submit(id)).rejects.toMatchObject({
      message: 'template-already-shared',
    });
    await templates().save(id, { ...input, name: 'Retiro novo', revision: 1 });
    await templates().submit(id);

    await mock.controls.signInAs(carla);
    expect((await desk()).submissions[0]?.published).toMatchObject({ name: 'Retiro curto' });
    const update = await submissionId();
    await expect(
      mock.client.moderation.reviewTemplate(update, { kind: 'reject', reason: ' ' }),
    ).rejects.toMatchObject({ message: 'missing-reason' });
    await mock.client.moderation.reviewTemplate(update, { kind: 'reject', reason: 'Repetido' });

    await mock.controls.signInAs(ana);
    expect(await templates().listPublic()).toMatchObject([{ name: 'Retiro curto' }]);
    expect(await sharing()).toEqual({ published: true, review: 'rejected', reason: 'Repetido' });
    await templates().stopSharing(id);
    expect(await templates().listPublic()).toEqual([]);
  });

  it('lets the moderation take it down, and only the moderation', async () => {
    const { id } = await templates().create(input);
    await templates().submit(id);
    await templates().cancelSubmission(id);
    await templates().submit(id);
    await expect(desk()).rejects.toMatchObject({ kind: 'forbidden' });
    await mock.controls.signInAs(carla);
    const sent = await submissionId();
    await mock.client.moderation.reviewTemplate(sent, { kind: 'approve' });

    await mock.client.moderation.takeDownTemplate(sent, 'Nome de pessoas');

    expect((await desk()).published).toEqual([]);
    await mock.controls.signInAs(ana);
    expect(await sharing()).toMatchObject({ review: 'taken-down', reason: 'Nome de pessoas' });
  });

  it('holds five waiting per account, and lets go of them with the template', async () => {
    const ids: string[] = [];
    for (let n = 0; n < 6; n++) ids.push((await templates().create(input)).id);
    for (const id of ids.slice(0, 5)) await templates().submit(id);
    const [first = '', , , , , last = ''] = ids;
    await expect(templates().submit(last)).rejects.toMatchObject({
      message: 'template-review-limit',
    });

    await templates().remove(first);

    await expect(templates().submit(last)).resolves.toBeUndefined();
  });
});
