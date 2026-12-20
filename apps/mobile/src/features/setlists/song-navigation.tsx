import { useMessages } from '@missa/app-core';
import { isItemPublished, type SetlistItem, type SetlistRevision } from '@missa/domain';
import { useRouter } from 'expo-router';
import { createContext, useContext, type ReactNode } from 'react';

interface SongNavigation {
  /** Aonde o título da música leva (RF46), e como o leitor de tela o diz. */
  destinationOf(item: SetlistItem): { readonly hint: string; readonly open: () => void };
  openInLibrary(item: SetlistItem): void;
}

const Navigation = createContext<SongNavigation | null>(null);

/**
 * O título de cada música do evento leva ao modo músico do evento, naquela música (RF46). A que os
 * músicos ainda não veem, por estar só no rascunho, abre na Biblioteca. A tela do evento continua
 * na pilha, com o repertório editado.
 */
export function SongNavigationProvider({
  published,
  setlistId,
  children,
}: {
  published: SetlistRevision | null;
  setlistId: string;
  children: ReactNode;
}) {
  const t = useMessages();
  const router = useRouter();
  const openInLibrary = ({ songId }: SetlistItem) => router.push(`/songs/${songId}`);
  const navigation: SongNavigation = {
    openInLibrary,
    destinationOf: (item) =>
      isItemPublished(published, item)
        ? {
            hint: t.setlist.titleOpensMusician,
            open: () =>
              router.push(`/play/${setlistId}?itemKey=${encodeURIComponent(item.itemKey)}`),
          }
        : { hint: t.setlist.titleOpensLibrary, open: () => openInLibrary(item) },
  };
  return <Navigation.Provider value={navigation}>{children}</Navigation.Provider>;
}

export function useSongNavigation(): SongNavigation {
  const navigation = useContext(Navigation);
  if (!navigation) throw new Error('Song titles need the SongNavigationProvider.');
  return navigation;
}
