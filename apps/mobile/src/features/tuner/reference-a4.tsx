import { DEFAULT_REFERENCE_A4, isReferenceA4 } from '@missa/chords';
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

/** Onde o aparelho guarda o Lá de referência do afinador: preferência local, não da conta. */
export interface ReferenceA4Store {
  read(): Promise<number | null>;
  write(hertz: number): Promise<void>;
}

/** Sem armazenamento (componente isolado), a escolha vale só enquanto a tela existir. */
const NOTHING_REMEMBERED: ReferenceA4Store = {
  read: async () => null,
  write: async () => undefined,
};

const StoreContext = createContext<ReferenceA4Store>(NOTHING_REMEMBERED);

export function ReferenceA4StoreProvider({
  store,
  children,
}: {
  store: ReferenceA4Store;
  children: ReactNode;
}) {
  return <StoreContext value={store}>{children}</StoreContext>;
}

/** Em hertz inteiros, de 430 a 450, como a tela oferece (ADR-033, decisão 3). */
function isOfferedReference(hertz: number): boolean {
  return Number.isInteger(hertz) && isReferenceA4(hertz);
}

/**
 * Lembrar o Lá é conveniência: se o aparelho não ler nem guardar, vale 440 Hz ou a escolha
 * desta visita, sem interromper a afinação.
 */
const keepInMemory = () => undefined;

/** Lá de referência do afinador, de 430 a 450 Hz, 440 Hz até a pessoa escolher outro. */
export function useReferenceA4() {
  const store = use(StoreContext);
  const [referenceA4, setReference] = useState(DEFAULT_REFERENCE_A4);
  const chosen = useRef(false);

  useEffect(() => {
    store.read().then((saved) => {
      // A escolha feita antes de o aparelho responder é mais nova que a guardada.
      if (!chosen.current && saved !== null && isOfferedReference(saved)) setReference(saved);
    }, keepInMemory);
  }, [store]);

  const setReferenceA4 = useCallback(
    (hertz: number) => {
      if (!isOfferedReference(hertz)) return;
      chosen.current = true;
      setReference(hertz);
      store.write(hertz).catch(keepInMemory);
    },
    [store],
  );

  return { referenceA4, setReferenceA4 };
}
