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
});
