import { describe, expect, it } from 'vitest';
import { SetlistsOfSpace } from './setlists-of-space';

describe('SetlistsOfSpace', () => {
  it('erases the setlists of every event of the space', async () => {
    const erased: (readonly string[])[] = [];
    const useCase = new SetlistsOfSpace(
      { eraseOf: (eventIds) => Promise.resolve(void erased.push(eventIds)) },
      { idsOf: (ministryId) => Promise.resolve([`${ministryId}-a`, `${ministryId}-b`]) },
    );

    await useCase.erase('space-1');

    expect(erased).toEqual([['space-1-a', 'space-1-b']]);
  });
});
