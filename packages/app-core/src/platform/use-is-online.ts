'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { useSimulatedOffline } from '../demo/mock-controls';
import { useNetworkStatus } from './services';

const always = () => true;

/** Falso só quando se sabe que não há rede: pelo aparelho ou pela simulação da demonstração. */
export function useIsOnline(): boolean {
  const network = useNetworkStatus();
  const subscribe = useCallback(
    (listener: () => void) => network?.subscribe(listener) ?? (() => {}),
    [network],
  );
  const read = network ? () => network.isOnline() : always;
  const online = useSyncExternalStore(subscribe, read, always);
  const simulatedOffline = useSimulatedOffline();
  return online && !simulatedOffline;
}
