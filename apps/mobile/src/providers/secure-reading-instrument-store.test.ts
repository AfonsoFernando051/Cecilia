import { items } from '../test/secure-store-mock';
import { createSecureReadingInstrumentStore } from './secure-reading-instrument-store';

const KEY = 'missa.reading.instrument';

describe('createSecureReadingInstrumentStore', () => {
  it('starts with nothing remembered', async () => {
    await expect(createSecureReadingInstrumentStore().read()).resolves.toBeNull();
  });

  it('returns what was written, after the app opens again', async () => {
    await createSecureReadingInstrumentStore().write('bass-5');

    await expect(createSecureReadingInstrumentStore().read()).resolves.toBe('bass-5');
  });

  it('ignores an instrument it does not know', async () => {
    items.set(KEY, 'violin');

    await expect(createSecureReadingInstrumentStore().read()).resolves.toBeNull();
  });
});
