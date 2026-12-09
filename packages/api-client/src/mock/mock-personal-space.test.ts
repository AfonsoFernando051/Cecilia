import { CAPABILITIES } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

let mock: MockApiClient;

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-11-30T12:00:00.000Z') });
  await mock.controls.signInAs(MOCK_IDS.users.ana);
});

const ministries = () => mock.client.ministries;

describe('personal space in the demonstration', () => {
  it('is already there for any account that lists its ministries (BR20)', async () => {
    const kinds = async () =>
      (await ministries().listMine()).map((summary) => summary.ministry.kind);

    expect((await kinds()).at(-1)).toBe('personal');
    await mock.client.session.signUp({
      displayName: 'Pessoa nova',
      email: 'nova@exemplo.invalid',
      password: 'senha-de-teste',
    });

    await expect(kinds()).resolves.toEqual(['personal']);
  });

  it('opens one per person, holding every capability, listed after the ministries', async () => {
    const space = await ministries().openPersonalSpace();

    expect(space).toMatchObject({ name: 'Meu espaço', kind: 'personal' });
    await expect(ministries().openPersonalSpace()).resolves.toEqual(space);
    const mine = await ministries().listMine();
    expect(mine.at(-1)).toMatchObject({
      ministry: space,
      capabilities: [...CAPABILITIES],
      memberCount: 1,
    });
    expect(mine.filter((summary) => summary.ministry.kind === 'personal')).toHaveLength(1);
  });

  it('refuses invitations and changes, like the server', async () => {
    const space = await ministries().openPersonalSpace();
    const { roles, members } = await ministries().get(space.id);
    const refused = { kind: 'conflict', message: 'personal_space' };

    await expect(ministries().createInvitation(space.id, roles[0]?.id ?? '')).rejects.toMatchObject(
      refused,
    );
    await expect(
      ministries().applyChange(space.id, {
        kind: 'revoke-member',
        memberId: members[0]?.id ?? '',
      }),
    ).rejects.toMatchObject(refused);
  });
});
