'use client';

import type { MockControls, MockSettings } from '@missa/api-client/mock';
import { createContext, use, useSyncExternalStore, type ReactNode } from 'react';

const MockControlsContext = createContext<MockControls | null>(null);

/** Controles do servidor simulado, usados apenas pelas ferramentas da demonstração. */
export function MockControlsProvider({
  controls,
  children,
}: {
  controls: MockControls;
  children: ReactNode;
}) {
  return <MockControlsContext value={controls}>{children}</MockControlsContext>;
}

export function useMockControls(): MockControls {
  const controls = use(MockControlsContext);
  if (!controls) throw new Error('MockControlsProvider ausente');
  return controls;
}

const unchanging = () => () => {};
const connected = () => false;

/** A simulação de falta de rede da demonstração; no modo real não há servidor simulado. */
export function useSimulatedOffline(): boolean {
  const controls = use(MockControlsContext);
  const read = controls ? () => controls.get().offline : connected;
  return useSyncExternalStore(controls?.subscribe ?? unchanging, read, read);
}

export function useMockSettings(): MockSettings {
  const controls = useMockControls();
  return useSyncExternalStore(controls.subscribe, controls.get, controls.get);
}
