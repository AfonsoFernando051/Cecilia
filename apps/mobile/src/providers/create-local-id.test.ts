import { createLocalId } from './create-local-id';

describe('createLocalId', () => {
  it('never repeats, even within the same millisecond', () => {
    const ids = Array.from({ length: 1000 }, createLocalId);

    expect(new Set(ids).size).toBe(1000);
  });
});
