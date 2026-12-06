'use client';

import {
  createInMemoryOfflineStore,
  downloadReducer,
  initialDownloadState,
  type DownloadEvent,
  type DownloadState,
  type StoredRevision,
} from '@missa/sync';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';
import { useApi, useClock, useContentHash, useOfflineStore } from '../platform/services';
import { runDownload } from './run-download';

const PROGRESS_DELAY_MS = 350;

interface DownloadsValue {
  readonly states: Readonly<Record<string, DownloadState>>;
  stateOf(eventId: string): DownloadState;
  download(eventId: string): Promise<void>;
  remove(eventId: string): Promise<void>;
  notifyRemoteRevision(eventId: string, revision: number): void;
  readLocal(eventId: string): Promise<StoredRevision | null>;
  clearAll(): Promise<void>;
}

const DownloadsContext = createContext<DownloadsValue | null>(null);

/**
 * Downloads SIMULADOS: a cópia fica na memória desta aba e some ao recarregar.
 * Persistência real (IndexedDB) pertence à E6.
 */
export function DownloadsProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const clock = useClock();
  const hash = useContentHash();
  const platformStore = useOfflineStore();
  const [store] = useState(() => platformStore ?? createInMemoryOfflineStore());
  const [states, setStates] = useState<Record<string, DownloadState>>({});

  const dispatchFor = useCallback(
    (eventId: string) => (event: DownloadEvent) =>
      setStates((current) => ({
        ...current,
        [eventId]: downloadReducer(current[eventId] ?? initialDownloadState, event),
      })),
    [],
  );

  const notifyRemoteRevision = useCallback(
    (eventId: string, revision: number) =>
      dispatchFor(eventId)({ type: 'remote-revision', revision }),
    [dispatchFor],
  );

  const value: DownloadsValue = {
    states,
    stateOf: (eventId) => states[eventId] ?? initialDownloadState,
    download: (eventId) =>
      runDownload({
        api,
        store,
        eventId,
        dispatch: dispatchFor(eventId),
        now: clock,
        hash,
        progressDelayMs: PROGRESS_DELAY_MS,
      }),
    remove: async (eventId) => {
      await store.remove(eventId);
      dispatchFor(eventId)({ type: 'removed' });
    },
    notifyRemoteRevision,
    readLocal: (eventId) => store.read(eventId),
    clearAll: async () => {
      await store.clear();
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
