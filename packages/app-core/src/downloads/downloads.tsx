'use client';

import {
  createInMemoryOfflineStore,
  downloadReducer,
  initialDownloadState,
  type DownloadEvent,
  type DownloadState,
  type OfflineKind,
  type OfflineStore,
  type StoredRevision,
} from '@missa/sync';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  useApi,
  useApiMode,
  useClock,
  useContentHash,
  useOpenOfflineStore,
  useSyncTriggers,
} from '../platform/services';
import { useSession } from '../session/session';
import type { CopyNotice } from './copy-notice';
import { createExclusive } from './exclusive';
import { payloadBytes } from './payload-size';
import { runDownload } from './run-download';
import { syncCopies } from './sync-copies';

/** Só a demonstração simula o andamento do download. */
const DEMO_PROGRESS_DELAY_MS = 350;

interface DownloadsValue {
  readonly states: Readonly<Record<string, DownloadState>>;
  /** As cópias que já estavam no aparelho foram lidas para a conta atual. */
  readonly ready: boolean;
  stateOf(eventId: string): DownloadState;
  /** `kind` diz se `eventId` é de um evento (padrão) ou de uma playlist (ADR-037). */
  download(eventId: string, kind?: OfflineKind): Promise<void>;
  remove(eventId: string): Promise<void>;
  notifyRemoteRevision(eventId: string, revision: number): void;
  /** Cópias que o servidor mandou apagar (acesso ou música retirados) e a pessoa ainda não viu. */
  readonly notices: readonly CopyNotice[];
  dismissNotice(eventId: string): void;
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
    ...(copy.manifest.kind ? { kind: copy.manifest.kind } : {}),
  },
  latestRevision: copy.manifest.revision,
});

/**
 * Downloads para uso offline. Onde a plataforma guarda as cópias no aparelho, cada conta usa o
 * seu armazenamento, lido ao abrir; sem isso (demonstração), as cópias ficam na memória e
 * somem ao recarregar. Ao abrir e quando a plataforma avisa (conexão de volta), confere cada
 * cópia com o servidor (RF22, BR12).
 */
export function DownloadsProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const clock = useClock();
  const hash = useContentHash();
  const openStore = useOpenOfflineStore();
  const syncTriggers = useSyncTriggers();
  const accountId = useSession().user?.id ?? null;
  const [memoryStore] = useState(() => createInMemoryOfflineStore());
  const [states, setStates] = useState<Record<string, DownloadState>>({});
  const [loadedStore, setLoadedStore] = useState<OfflineStore | null>(null);
  const [notices, setNotices] = useState<CopyNotice[]>([]);
  /** Downloads pedidos pela pessoa, que a conferência automática não deve atropelar. */
  const downloading = useRef(new Set<string>());
  /** As escritas no armazenamento não se cruzam: ver `createExclusive`. */
  const [exclusive] = useState(createExclusive);
  const cleanupGeneration = useRef(0);

  // Com armazenamento no aparelho, só há cópias quando há conta (ADR-016).
  const store = useMemo<OfflineStore | null>(() => {
    if (!openStore) return memoryStore;
    return accountId === null ? null : openStore(accountId);
  }, [openStore, accountId, memoryStore]);

  useEffect(() => {
    setStates({});
    setNotices([]);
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

  // Confere as cópias ao abrir e a cada aviso da plataforma. Uma conferência por vez; um pedido
  // feito durante ela vale uma nova ao final. O que chega depois de trocar de conta é ignorado.
  useEffect(() => {
    if (!store || loadedStore !== store) return;
    let active = true;
    let running = false;
    let requestedAgain = false;
    const run = async () => {
      if (running) {
        requestedAgain = true;
        return;
      }
      running = true;
      do {
        requestedAgain = false;
        await syncCopies({
          offline: api.offline,
          playlists: api.playlists,
          store,
          hash,
          now: clock,
          dispatchFor: (eventId) => {
            const dispatch = dispatchFor(eventId);
            return (event) => active && dispatch(event);
          },
          onEraseFailure: (eventId, reason) => {
            if (active) dispatchFor(eventId)({ type: 'failed', reason });
          },
          onRemoved: (notice) => active && setNotices((now) => [...now, notice]),
          skip: (eventId) => downloading.current.has(eventId),
          exclusive,
        });
      } while (requestedAgain && active);
      running = false;
    };
    void run();
    const stopListening = syncTriggers?.(() => void run());
    return () => {
      active = false;
      stopListening?.();
    };
  }, [store, loadedStore, api, hash, clock, dispatchFor, syncTriggers, exclusive]);

  const notifyRemoteRevision = useCallback(
    (eventId: string, revision: number) =>
      dispatchFor(eventId)({ type: 'remote-revision', revision }),
    [dispatchFor],
  );

  const value: DownloadsValue = {
    states,
    ready: store !== null && loadedStore === store,
    stateOf: (eventId) => states[eventId] ?? initialDownloadState,
    download: async (eventId, kind = 'event') => {
      if (!store) return;
      downloading.current.add(eventId);
      const generation = cleanupGeneration.current;
      const isCurrent = () => cleanupGeneration.current === generation;
      const dispatch = dispatchFor(eventId);
      try {
        await runDownload({
          api,
          kind,
          store,
          eventId,
          dispatch: (event) => {
            if (isCurrent()) dispatch(event);
          },
          write: (work) =>
            exclusive(async () => {
              if (isCurrent()) await work();
            }),
          now: clock,
          hash,
          progressDelayMs: demo ? DEMO_PROGRESS_DELAY_MS : 0,
        });
      } finally {
        downloading.current.delete(eventId);
      }
    },
    remove: async (eventId) => {
      await exclusive(async () => {
        const dispatch = dispatchFor(eventId);
        if (store) {
          try {
            await store.remove(eventId);
          } catch {
            // A limpeza das chaves pode falhar depois de o conteúdo já ter sido apagado.
            const removed = await store.read(eventId).then(
              (copy) => copy === null,
              () => false,
            );
            if (!removed) {
              dispatch({ type: 'failed', reason: 'storage' });
              return;
            }
          }
        }
        dispatch({ type: 'removed' });
      });
    },
    notifyRemoteRevision,
    notices,
    dismissNotice: (eventId) =>
      setNotices((now) => now.filter((notice) => notice.eventId !== eventId)),
    readLocal: async (eventId) => (store ? store.read(eventId) : null),
    clearAll: async () => {
      cleanupGeneration.current += 1;
      if (store) await exclusive(() => store.clear());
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
