import { publishedPosition, type SetlistItem, type SetlistRevision } from '@missa/domain';
import { createContext, useContext, type ReactNode } from 'react';

export const librarySongPath = (songId: string) => `/songs/${songId}` as const;

type Path = `/songs/${string}` | `/play/${string}`;

const SongPath = createContext<(item: SetlistItem) => Path>(({ songId }) =>
  librarySongPath(songId),
);

/**
 * Aonde o título de cada música do evento leva (RF46): ao modo músico do evento, naquela música.
 * A que os músicos ainda não veem, por estar só no rascunho, abre na Biblioteca.
 */
export function SongPathProvider({
  published,
  setlistId,
  children,
}: {
  published: SetlistRevision | null;
  setlistId: string;
  children: ReactNode;
}) {
  const pathOf = (item: SetlistItem) => {
    const position = publishedPosition(published, item);
    return position === null
      ? librarySongPath(item.songId)
      : (`/play/${setlistId}?item=${position}` as const);
  };
  return <SongPath.Provider value={pathOf}>{children}</SongPath.Provider>;
}

export const useSongPath = () => useContext(SongPath);
