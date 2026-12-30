import type { User } from '@missa/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLocalIdentityStore } from './local-identity-store';

const ana: User = {
  id: 'u1',
  displayName: 'Ana',
  email: 'ana@exemplo.invalid',
  isModerator: true,
  isAdmin: false,
};

describe('createLocalIdentityStore', () => {
  beforeEach(() => localStorage.clear());

  it('has nobody before one is written', async () => {
    expect(await createLocalIdentityStore().read()).toBeNull();
  });

  it('keeps the account after the app restarts', async () => {
    await createLocalIdentityStore().write(ana);

    expect(await createLocalIdentityStore().read()).toEqual(ana);
  });

  it('forgets the account on clear', async () => {
    const store = createLocalIdentityStore();
    await store.write(ana);

    await store.clear();

    expect(await store.read()).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('still knows an account remembered before there were administrators', async () => {
    localStorage.setItem('missa-identity', JSON.stringify({ ...ana, isAdmin: undefined }));

    expect(await createLocalIdentityStore().read()).toEqual({ ...ana, isAdmin: false });
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['something that is not an account', JSON.stringify(['u1'])],
    ['an account without id', JSON.stringify({ ...ana, id: undefined })],
    ['an account with an empty id', JSON.stringify({ ...ana, id: '' })],
    [
      'an account whose moderator flag is not a boolean',
      JSON.stringify({ ...ana, isModerator: 'sim' }),
    ],
    [
      'an account whose administrator flag is not a boolean',
      JSON.stringify({ ...ana, isAdmin: 'sim' }),
    ],
  ])('ignores %s', async (_, stored) => {
    localStorage.setItem('missa-identity', stored);

    expect(await createLocalIdentityStore().read()).toBeNull();
  });

  it('keeps only what the app uses of the account', async () => {
    localStorage.setItem('missa-identity', JSON.stringify({ ...ana, token: 'segredo' }));

    expect(await createLocalIdentityStore().read()).toEqual(ana);
  });

  it('overwrites the account when the browser refuses to remove it', async () => {
    const store = createLocalIdentityStore();
    await store.write(ana);
    const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => {
      throw new Error('blocked');
    });

    await store.clear();

    remove.mockRestore();
    expect(await createLocalIdentityStore().read()).toBeNull();
  });
});
