import type { MinistrySummary } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { Ministries } from './ministries';
import type { MinistryRepository, NewMinistry, NewPersonalSpace } from './ports';

const ROLES = { coordinator: 'Leaders', musician: 'Players' };

describe('Ministries', () => {
  it('opens a personal space with the owner holding everything and no second role', async () => {
    const asked: NewPersonalSpace[] = [];
    const space = { id: 'space-1', name: 'My space', kind: 'personal' } as const;
    const repository: MinistryRepository = {
      create: () => Promise.reject(new Error('Não é um ministério.')),
      findOrCreatePersonalSpace: (wanted) => {
        asked.push(wanted);
        return Promise.resolve(space);
      },
      summariesOf: () => Promise.resolve([]),
    };
    const useCase = new Ministries(repository, ROLES, 'My space');

    await expect(useCase.openPersonalSpace('user-1')).resolves.toBe(space);

    expect(asked).toEqual([
      {
        name: 'My space',
        createdBy: 'user-1',
        coordinatorRole: 'Leaders',
        coordinatorCapabilities: CAPABILITIES,
      },
    ]);
  });

  it('starts a ministry with the two roles it was given, the first holding everything', async () => {
    const created: NewMinistry[] = [];
    const repository: MinistryRepository = {
      create: (ministry) => {
        created.push(ministry);
        return Promise.resolve({ id: 'ministry-1', name: ministry.name, kind: 'group' });
      },
      findOrCreatePersonalSpace: () => Promise.reject(new Error('Não é um espaço pessoal.')),
      summariesOf: () => Promise.resolve([]),
    };
    const useCase = new Ministries(repository, ROLES, 'My space');

    await useCase.create('user-1', 'Coral');

    expect(created).toEqual([
      {
        name: 'Coral',
        createdBy: 'user-1',
        coordinatorRole: 'Leaders',
        coordinatorCapabilities: CAPABILITIES,
        musicianRole: 'Players',
      },
    ]);
  });

  const listed = (kind: 'group' | 'personal', id: string): MinistrySummary => ({
    ministry: { id, name: id, kind },
    roleName: 'Leaders',
    capabilities: CAPABILITIES,
    memberCount: 1,
  });

  /** Repositório que passa a listar o espaço depois de criado. */
  const storeWith = (mine: MinistrySummary[]) => {
    let opened = 0;
    const repository: MinistryRepository = {
      create: () => Promise.reject(new Error('Não é um ministério.')),
      findOrCreatePersonalSpace: () => {
        opened += 1;
        mine.push(listed('personal', 'space-1'));
        return Promise.resolve({ id: 'space-1', name: 'My space', kind: 'personal' });
      },
      summariesOf: () => Promise.resolve([...mine]),
    };
    return { useCase: new Ministries(repository, ROLES, 'My space'), opened: () => opened };
  };

  it('gives an account its personal space the first time it lists its ministries (BR20)', async () => {
    const { useCase, opened } = storeWith([]);

    await expect(useCase.listFor('user-1')).resolves.toEqual([listed('personal', 'space-1')]);
    await useCase.listFor('user-1');

    expect(opened()).toBe(1);
  });

  it('also gives it to someone who already belongs to a ministry', async () => {
    const { useCase } = storeWith([listed('group', 'choir')]);

    await expect(useCase.listFor('user-1')).resolves.toEqual([
      listed('group', 'choir'),
      listed('personal', 'space-1'),
    ]);
  });
});
