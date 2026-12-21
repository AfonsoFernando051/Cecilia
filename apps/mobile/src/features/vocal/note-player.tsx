import type { NotePlayer } from '@missa/app-core';
import { createContext, use, type ReactNode } from 'react';

/** Sem som (componente isolado). O app usa o do aparelho, criado nos provedores. */
const SILENT: NotePlayer = { play: () => () => undefined };

const NotePlayerContext = createContext<NotePlayer>(SILENT);

export function NotePlayerProvider({
  player,
  children,
}: {
  player: NotePlayer;
  children: ReactNode;
}) {
  return <NotePlayerContext value={player}>{children}</NotePlayerContext>;
}

export const useNotePlayer = () => use(NotePlayerContext);
