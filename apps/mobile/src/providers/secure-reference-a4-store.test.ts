import { items } from '../test/secure-store-mock';
import { createSecureReferenceA4Store } from './secure-reference-a4-store';

const KEY = 'missa.tuner.referenceA4';

describe('createSecureReferenceA4Store', () => {
  it('starts with nothing remembered', async () => {
    await expect(createSecureReferenceA4Store().read()).resolves.toBeNull();
  });

  it('returns what was written, after the app opens again', async () => {
    await createSecureReferenceA4Store().write(432);

    await expect(createSecureReferenceA4Store().read()).resolves.toBe(432);
    expect(items.get(KEY)).toBe('432');
  });

  it.each(['', 'quatrocentos', '44O'])('ignores what is not a number: "%s"', async (stored) => {
    items.set(KEY, stored);

    await expect(createSecureReferenceA4Store().read()).resolves.toBeNull();
  });
});
