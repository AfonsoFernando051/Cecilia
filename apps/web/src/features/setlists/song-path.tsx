'use client';

import { publishedPosition, type SetlistItem, type SetlistRevision } from '@missa/domain';
import { createContext, useContext, type ReactNode } from 'react';
import { playPath } from '../musician-mode/play-path';

export const librarySongPath = (songId: string) => `/songs/${songId}`;

const SongPath = createContext<(item: SetlistItem) => string>(({ songId }) =>
  librarySongPath(songId),
);

/**
 * Aonde o título de cada música do evento leva (RF46): ao modo músico do evento, naquela música.
 * A que os músicos ainda não veem, por estar só no rascunho, abre na Biblioteca.
 */
export function SongPathProvider({
  published,
  setlistId,
  eventId,
  children,
}: {
  published: SetlistRevision | null;
  setlistId: string;
  /** A data de onde a pessoa saiu, para voltar a ela (BR39). */
  eventId: string;
  children: ReactNode;
}) {
  const pathOf = (item: SetlistItem) => {
    const position = publishedPosition(published, item);
    return position === null
      ? librarySongPath(item.songId)
      : playPath(setlistId, { openedFrom: eventId, item: position });
  };
  return <SongPath.Provider value={pathOf}>{children}</SongPath.Provider>;
}

export const useSongPath = () => useContext(SongPath);
