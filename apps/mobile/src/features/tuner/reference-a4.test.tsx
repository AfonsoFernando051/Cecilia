import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { type ReferenceA4Store, ReferenceA4StoreProvider, useReferenceA4 } from './reference-a4';

function memoryStore(saved: number | null = null) {
  const writes: number[] = [];
  const store: ReferenceA4Store = {
    read: async () => saved,
    write: async (hertz) => {
      writes.push(hertz);
    },
  };
  return { store, writes };
}

async function open(store: ReferenceA4Store) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ReferenceA4StoreProvider store={store}>{children}</ReferenceA4StoreProvider>
  );
  const view = await renderHook(useReferenceA4, { wrapper });
  // A leitura do aparelho é assíncrona.
  await act(async () => undefined);
  return view;
}

describe('useReferenceA4', () => {
  it('starts at 440 Hz when nothing is remembered', async () => {
    const { result } = await open(memoryStore().store);

    expect(result.current.referenceA4).toBe(440);
  });

  it('uses the A4 remembered on this device', async () => {
    const { result } = await open(memoryStore(432).store);

    expect(result.current.referenceA4).toBe(432);
  });

  it.each([429, 451, 440.5])(
    'ignores a remembered value the screen does not offer: %d',
    async (hertz) => {
      const { result } = await open(memoryStore(hertz).store);

      expect(result.current.referenceA4).toBe(440);
    },
  );

  it('remembers the choice on the device', async () => {
    const { store, writes } = memoryStore();
    const { result } = await open(store);

    await act(async () => result.current.setReferenceA4(445));

    expect(result.current.referenceA4).toBe(445);
    expect(writes).toEqual([445]);
  });

  it('refuses a value outside 430 to 450 Hz', async () => {
    const { store, writes } = memoryStore();
    const { result } = await open(store);

    await act(async () => result.current.setReferenceA4(460));

    expect(result.current.referenceA4).toBe(440);
    expect(writes).toEqual([]);
  });

  it('keeps the choice made before the device answered', async () => {
    let answer: (hertz: number | null) => void = () => {};
    const store: ReferenceA4Store = {
      read: () => new Promise((resolve) => (answer = resolve)),
      write: async () => undefined,
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ReferenceA4StoreProvider store={store}>{children}</ReferenceA4StoreProvider>
    );
    const { result } = await renderHook(useReferenceA4, { wrapper });

    await act(async () => result.current.setReferenceA4(436));
    await act(async () => answer(432));

    expect(result.current.referenceA4).toBe(436);
  });

  it('keeps the choice for this visit when the device cannot store it', async () => {
    const store: ReferenceA4Store = {
      read: async () => {
        throw new Error('unavailable');
      },
      write: async () => {
        throw new Error('unavailable');
      },
    };
    const { result } = await open(store);

    await act(async () => result.current.setReferenceA4(442));

    expect(result.current.referenceA4).toBe(442);
  });

  it('works for this visit only without a store, as in an isolated component', async () => {
    const { result } = await renderHook(useReferenceA4);

    await act(async () => result.current.setReferenceA4(438));

    expect(result.current.referenceA4).toBe(438);
  });
});
