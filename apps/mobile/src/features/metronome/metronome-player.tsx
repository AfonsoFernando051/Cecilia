import type { MetronomePlayer } from '@missa/app-core';
import { createContext, use, type ReactNode } from 'react';

/** Sem som (componente isolado). O app usa o do aparelho, criado nos provedores. */
const SILENT: MetronomePlayer = {
  start: () => ({ position: () => 0, stop: () => undefined }),
};

const MetronomePlayerContext = createContext<MetronomePlayer>(SILENT);

export function MetronomePlayerProvider({
  player,
  children,
}: {
  player: MetronomePlayer;
  children: ReactNode;
}) {
  return <MetronomePlayerContext value={player}>{children}</MetronomePlayerContext>;
}

export const useMetronomePlayer = () => use(MetronomePlayerContext);
