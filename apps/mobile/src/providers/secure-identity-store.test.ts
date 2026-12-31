import type { User } from '@missa/domain';
import * as SecureStore from 'expo-secure-store';
import { createSecureIdentityStore } from './secure-identity-store';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'this-device',
}));

const ana: User = {
  id: 'u1',
  displayName: 'Ana',
  email: 'ana@exemplo.invalid',
  isModerator: false,
  isAdmin: true,
};

const stored = (value: unknown) =>
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(value));

describe('createSecureIdentityStore', () => {
  it('reads back who administers the platform', async () => {
    stored(ana);

    expect(await createSecureIdentityStore().read()).toEqual(ana);
  });

  it('still knows an account remembered before there were administrators', async () => {
    stored({ ...ana, isAdmin: undefined });

    expect(await createSecureIdentityStore().read()).toEqual({ ...ana, isAdmin: false });
  });

  it('ignores an account whose administrator flag is not a boolean', async () => {
    stored({ ...ana, isAdmin: 'sim' });

    expect(await createSecureIdentityStore().read()).toBeNull();
  });

  it('overwrites the account when the device refuses to delete it', async () => {
    stored(ana);
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('blocked'));
    jest.mocked(SecureStore.setItemAsync).mockImplementationOnce(async (_key, value) => {
      jest.mocked(SecureStore.getItemAsync).mockResolvedValue(value);
    });

    await createSecureIdentityStore().clear();

    expect(await createSecureIdentityStore().read()).toBeNull();
  });
});
