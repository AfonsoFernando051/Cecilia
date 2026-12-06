import { items, WHEN_UNLOCKED_THIS_DEVICE_ONLY, writes } from '../test/secure-store-mock';
import { createSecureSecretStore } from './secure-secret-store';

describe('secure secret store', () => {
  it('keeps the refresh secret in the system secure storage, only on this device', async () => {
    const store = createSecureSecretStore();

    expect(await store.read()).toBeNull();
    await store.write('segredo');

    expect(await store.read()).toBe('segredo');
    expect([...items.values()]).toEqual(['segredo']);
    expect(writes[0]?.options).toEqual({
      keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  });

  it('removes the secret', async () => {
    const store = createSecureSecretStore();
    await store.write('segredo');

    await store.clear();

    expect(await store.read()).toBeNull();
    expect(items.size).toBe(0);
  });
});
