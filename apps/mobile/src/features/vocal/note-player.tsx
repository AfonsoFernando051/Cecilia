import { createContext, use, type ReactNode } from 'react';

/** Toca notas de referência; devolve como parar. Fica atrás desta porta para os testes. */
export interface NotePlayer {
  play(notes: readonly number[], secondsPerNote: number): () => void;
}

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
