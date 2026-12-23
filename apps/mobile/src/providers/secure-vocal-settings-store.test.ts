import { items } from '../test/secure-store-mock';
import { createSecureVocalSettingsStore } from './secure-vocal-settings-store';

const KEY = 'missa.vocal';

describe('createSecureVocalSettingsStore', () => {
  it('starts with nothing remembered', async () => {
    await expect(createSecureVocalSettingsStore().read()).resolves.toBeNull();
  });

  it('returns what was written', async () => {
    const settings = {
      suggest: false,
      voice: 'low' as const,
      tempo: 'fast' as const,
      span: { lowest: 45, highest: 64 },
      progress: { range: { level: 1, comfortable: 2, countedOn: '2026-12-21' } },
      dismissed: ['mass'],
    };
    await createSecureVocalSettingsStore().write(settings);

    await expect(createSecureVocalSettingsStore().read()).resolves.toEqual(settings);
  });

  it.each([
    ['text that is not JSON', 'grave'],
    ['a value that is not an object', '3'],
  ])('ignores %s', async (_, stored) => {
    items.set(KEY, stored);

    await expect(createSecureVocalSettingsStore().read()).resolves.toBeNull();
  });

  it('keeps the valid choices of a stored value and drops the rest', async () => {
    items.set(KEY, '{"suggest":"yes","voice":"bass","dismissed":["a",3]}');

    await expect(createSecureVocalSettingsStore().read()).resolves.toEqual({
      suggest: true,
      voice: 'medium',
      span: null,
      tempo: 'normal',
      progress: {},
      dismissed: ['a'],
    });
  });
});
