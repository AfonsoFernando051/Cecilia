'use client';

import { useMessages } from '@missa/app-core';
import { isItemPublished, type SetlistItem, type SetlistRevision } from '@missa/domain';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useState, type MouseEvent, type ReactNode } from 'react';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { ASKS_ON_ITS_OWN } from './leave-guard';
import { playPath } from '../musician-mode/play-path';

interface SongNavigation {
  /** Aonde o título da música leva (RF46). */
  destinationOf(item: SetlistItem): { readonly path: string; readonly hint: string };
  /** O modo músico só com o momento destas músicas (BR82); sem nenhuma publicada, `null`. */
  momentPath(items: readonly SetlistItem[]): string | null;
  /** Pergunta antes de perder a edição; senão, deixa o link seguir. */
  onLeave(path: string, click: MouseEvent): void;
  openInLibrary(item: SetlistItem): void;
}

const librarySongPath = ({ songId }: SetlistItem) => `/songs/${songId}`;

const Navigation = createContext<SongNavigation | null>(null);

/**
 * O título de cada música do evento leva ao modo músico do evento, naquela música (RF46). A de um
 * momento com nome livre fica só nele; a missa segue o rito inteiro (BR82). A que os
 * músicos ainda não veem, por estar só no rascunho, abre na Biblioteca. Sair desta tela descarta o
 * repertório editado e não salvo: pergunta antes.
 */
export function SongNavigationProvider({
  published,
  setlistId,
  eventId,
  unsaved,
  children,
}: {
  published: SetlistRevision | null;
  setlistId: string;
  /** A data de onde a pessoa saiu, para voltar a ela (BR39). */
  eventId: string;
  unsaved: boolean;
  children: ReactNode;
}) {
  const t = useMessages();
  const router = useRouter();
  const [leavingTo, setLeavingTo] = useState<string | null>(null);
  const musicianPath = ({ itemKey, momentName }: SetlistItem) =>
    playPath(setlistId, { openedFrom: eventId, itemKey, momentOnly: momentName !== null });
  const navigation: SongNavigation = {
    momentPath: (items) => {
      const first = items.find((item) => isItemPublished(published, item));
      return first ? musicianPath(first) : null;
    },
    destinationOf: (item) =>
      isItemPublished(published, item)
        ? {
            path: musicianPath(item),
            hint: t.setlist.titleOpensMusician,
          }
        : { path: librarySongPath(item), hint: t.setlist.titleOpensLibrary },
    onLeave: (path, click) => {
      // Noutra aba ou janela, esta tela continua aberta com a edição.
      if (!unsaved || click.metaKey || click.ctrlKey || click.shiftKey) return;
      click.preventDefault();
      setLeavingTo(path);
    },
    openInLibrary: (item) =>
      unsaved ? setLeavingTo(librarySongPath(item)) : router.push(librarySongPath(item)),
  };
  return (
    <Navigation.Provider value={navigation}>
      {children}
      <Dialog open={leavingTo !== null} onOpenChange={(open) => !open && setLeavingTo(null)}>
        <DialogContent>
          <DialogTitle className="text-xl">{t.setlist.leaveUnsavedTitle}</DialogTitle>
          <DialogDescription>{t.setlist.leaveUnsavedMessage}</DialogDescription>
          <div className="flex flex-wrap gap-2">
            <DialogClose asChild>
              <Button>{t.common.back}</Button>
            </DialogClose>
            <ButtonLink {...ASKS_ON_ITS_OWN} variant="outline" href={leavingTo ?? ''}>
              {t.setlist.leaveUnsaved}
            </ButtonLink>
          </div>
        </DialogContent>
      </Dialog>
    </Navigation.Provider>
  );
}

export function useSongNavigation(): SongNavigation {
  const navigation = useContext(Navigation);
  if (!navigation) throw new Error('Song titles need the SongNavigationProvider.');
  return navigation;
}
