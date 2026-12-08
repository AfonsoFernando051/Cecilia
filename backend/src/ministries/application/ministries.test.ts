import { CAPABILITIES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { Ministries } from './ministries';
import type { MinistryRepository, NewMinistry } from './ports';

describe('Ministries', () => {
  it('starts a ministry with the two roles it was given, the first holding everything', async () => {
    const created: NewMinistry[] = [];
    const repository: MinistryRepository = {
      create: (ministry) => {
        created.push(ministry);
        return Promise.resolve({ id: 'ministry-1', name: ministry.name });
      },
      summariesOf: () => Promise.resolve([]),
    };
    const useCase = new Ministries(repository, { coordinator: 'Leaders', musician: 'Players' });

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
