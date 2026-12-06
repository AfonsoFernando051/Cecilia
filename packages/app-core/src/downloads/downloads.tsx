'use client';

import {
  createInMemoryOfflineStore,
  downloadReducer,
  initialDownloadState,
  type DownloadEvent,
  type DownloadState,
  type OfflineStore,
  type StoredRevision,
} from '@missa/sync';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  useApi,
  useApiMode,
  useClock,
  useContentHash,
  useOpenOfflineStore,
} from '../platform/services';
import { useSession } from '../session/session';
import { payloadBytes } from './payload-size';
import { runDownload } from './run-download';

/** Só a demonstração simula o andamento do download. */
const DEMO_PROGRESS_DELAY_MS = 350;

interface DownloadsValue {
  readonly states: Readonly<Record<string, DownloadState>>;
  /** As cópias que já estavam no aparelho foram lidas para a conta atual. */
  readonly ready: boolean;
  stateOf(eventId: string): DownloadState;
  download(eventId: string): Promise<void>;
  remove(eventId: string): Promise<void>;
  notifyRemoteRevision(eventId: string, revision: number): void;
  readLocal(eventId: string): Promise<StoredRevision | null>;
  clearAll(): Promise<void>;
}

const DownloadsContext = createContext<DownloadsValue | null>(null);

const stateOfCopy = (copy: StoredRevision): DownloadState => ({
  status: 'ready',
  current: {
    revision: copy.manifest.revision,
    eventTitle: copy.manifest.eventTitle,
    downloadedAt: copy.downloadedAt,
    validUntil: copy.manifest.validUntil,
    sizeBytes: payloadBytes(copy.payloads),
  },
  latestRevision: copy.manifest.revision,
});

/**
 * Downloads para uso offline. Onde a plataforma guarda as cópias no aparelho, cada conta usa o
 * seu armazenamento, lido ao abrir; sem isso (demonstração), as cópias ficam na memória e
 * somem ao recarregar.
 */
export function DownloadsProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const clock = useClock();
  const hash = useContentHash();
  const openStore = useOpenOfflineStore();
  const accountId = useSession().user?.id ?? null;
  const [memoryStore] = useState(() => createInMemoryOfflineStore());
  const [states, setStates] = useState<Record<string, DownloadState>>({});
  const [loadedStore, setLoadedStore] = useState<OfflineStore | null>(null);

  // Com armazenamento no aparelho, só há cópias quando há conta (ADR-016).
  const store = useMemo<OfflineStore | null>(() => {
    if (!openStore) return memoryStore;
    return accountId === null ? null : openStore(accountId);
  }, [openStore, accountId, memoryStore]);

  useEffect(() => {
    setStates({});
    setLoadedStore(null);
    if (!store) return;
    let current = true;
    void store.list().then(
      (copies) => {
        if (!current) return;
        const found = Object.fromEntries(
          copies.map((copy) => [copy.manifest.eventId, stateOfCopy(copy)]),
        );
        // O que já mudou durante a leitura vale mais do que o lido.
        setStates((now) => ({ ...found, ...now }));
        setLoadedStore(store);
      },
      // Armazenamento ilegível: segue sem cópias, e baixar de novo as grava de novo.
      () => current && setLoadedStore(store),
    );
    return () => {
      current = false;
    };
  }, [store]);

  const dispatchFor = useCallback(
    (eventId: string) => (event: DownloadEvent) =>
      setStates((current) => {
        const before = current[eventId] ?? initialDownloadState;
        const after = downloadReducer(before, event);
        // Um evento sem efeito não cria entrada: ela esconderia a cópia lida do aparelho.
        return after === before ? current : { ...current, [eventId]: after };
      }),
    [],
  );

  const notifyRemoteRevision = useCallback(
    (eventId: string, revision: number) =>
      dispatchFor(eventId)({ type: 'remote-revision', revision }),
    [dispatchFor],
  );

  const value: DownloadsValue = {
    states,
    ready: store !== null && loadedStore === store,
    stateOf: (eventId) => states[eventId] ?? initialDownloadState,
    download: async (eventId) => {
      if (!store) return;
      await runDownload({
        api,
        store,
        eventId,
        dispatch: dispatchFor(eventId),
        now: clock,
        hash,
        progressDelayMs: demo ? DEMO_PROGRESS_DELAY_MS : 0,
      });
    },
    remove: async (eventId) => {
      await store?.remove(eventId);
      dispatchFor(eventId)({ type: 'removed' });
    },
    notifyRemoteRevision,
    readLocal: async (eventId) => (store ? store.read(eventId) : null),
    clearAll: async () => {
      await store?.clear();
      setStates({});
    },
  };
  return <DownloadsContext value={value}>{children}</DownloadsContext>;
}

export function useDownloads(): DownloadsValue {
  const value = use(DownloadsContext);
  if (!value) throw new Error('DownloadsProvider ausente');
  return value;
}
