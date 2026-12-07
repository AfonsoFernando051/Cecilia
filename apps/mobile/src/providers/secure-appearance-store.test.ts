import { items } from '../test/secure-store-mock';
import { createSecureAppearanceStore } from './secure-appearance-store';

const KEY = 'missa.appearance';

describe('createSecureAppearanceStore', () => {
  it('starts with nothing remembered', async () => {
    await expect(createSecureAppearanceStore().read()).resolves.toEqual({});
  });

  it('returns what was written', async () => {
    await createSecureAppearanceStore().write({ preference: 'dark', palette: 'teal' });

    await expect(createSecureAppearanceStore().read()).resolves.toEqual({
      preference: 'dark',
      palette: 'teal',
    });
  });

  it.each([
    ['text that is not JSON', 'teal'],
    ['a value that is not an object', '3'],
    ['null', 'null'],
    ['unknown choices', '{"preference":"sepia","palette":"purple"}'],
  ])('ignores %s', async (_, stored) => {
    items.set(KEY, stored);

    await expect(createSecureAppearanceStore().read()).resolves.toEqual({});
  });
});
