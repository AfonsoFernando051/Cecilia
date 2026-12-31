'use client';

import { useMessages } from '@missa/app-core';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';

/** Marca o link que já pergunta por conta própria, ou que é a resposta a essa pergunta. */
export const ASKS_ON_ITS_OWN = { 'data-asks-on-its-own': '' } as const;

/** Aonde o clique leva dentro do site; `null` se esta tela continua aberta com a edição. */
function pathLeftTo(click: MouseEvent): string | null {
  if (click.defaultPrevented || click.button !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  const link = click.target instanceof Element ? click.target.closest('a') : null;
  if (!link?.href || (link.target && link.target !== '_self') || link.download) return null;
  if (link.dataset.asksOnItsOwn !== undefined) return null;
  const { origin, pathname, search, hash } = new URL(link.href);
  const here = window.location;
  if (origin !== here.origin || (pathname === here.pathname && search === here.search)) return null;
  return `${pathname}${search}${hash}`;
}

/**
 * Com o repertório editado e não salvo, pergunta antes de um link, de `leaveTo` ou do voltar do
 * navegador descartar a edição. Fechar ou recarregar a página usa o aviso do próprio navegador. Sem
 * a API de navegação, ou quando o navegador não deixa segurar o voltar, ele segue sem perguntar.
 */
export function useLeaveGuard(unsaved: boolean) {
  const router = useRouter();
  const [exit, setExit] = useState<{ readonly go: () => void } | null>(null);
  const confirmed = useRef(false);

  useEffect(() => {
    if (!unsaved) return;
    confirmed.current = false;
    const askOnLink = (click: MouseEvent) => {
      const path = pathLeftTo(click);
      if (path === null) return;
      click.preventDefault();
      setExit({ go: () => router.push(path) });
    };
    const askOnBack = (event: NavigateEvent) => {
      if (confirmed.current || event.navigationType !== 'traverse' || !event.cancelable) return;
      const { key } = event.destination;
      event.preventDefault();
      setExit({ go: () => void window.navigation.traverseTo(key) });
    };
    const warnOnUnload = (event: BeforeUnloadEvent) => {
      if (!confirmed.current) event.preventDefault();
    };
    const navigation = 'navigation' in window ? window.navigation : null;
    // Na captura: o `Link` do Next navega assim que o clique chega a ele.
    document.addEventListener('click', askOnLink, true);
    window.addEventListener('beforeunload', warnOnUnload);
    navigation?.addEventListener('navigate', askOnBack);
    return () => {
      document.removeEventListener('click', askOnLink, true);
      window.removeEventListener('beforeunload', warnOnUnload);
      navigation?.removeEventListener('navigate', askOnBack);
    };
  }, [router, unsaved]);

  return {
    leaveTo: (path: string) =>
      unsaved ? setExit({ go: () => router.push(path) }) : router.push(path),
    question: (
      <LeaveQuestion
        open={exit !== null}
        onStay={() => setExit(null)}
        onLeave={() => {
          confirmed.current = true;
          setExit(null);
          exit?.go();
        }}
      />
    ),
  };
}

function LeaveQuestion({
  open,
  onStay,
  onLeave,
}: {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  const t = useMessages();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onStay()}>
      <DialogContent>
        <DialogTitle className="text-xl">{t.setlist.leaveUnsavedTitle}</DialogTitle>
        <DialogDescription>{t.setlist.leaveUnsavedMessage}</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <DialogClose asChild>
            <Button>{t.common.back}</Button>
          </DialogClose>
          <Button variant="outline" onClick={onLeave}>
            {t.setlist.leaveUnsaved}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
