'use client';

import { useListenLinks, useMessages } from '@missa/app-core';
import type { SongLinks } from '@missa/domain';
import { BrandIcon } from './brand/brand-icon';
import { Button } from './ui/button';

interface ListenLinksProps {
  readonly links: SongLinks | undefined;
  /** Nas listas, o nome acessível de cada botão precisa dizer de qual música é. */
  readonly songTitle?: string;
}

/** Abre a gravação no serviço dela; nada aparece quando a música não tem link (BR19). */
export function ListenLinks({ links, songTitle }: ListenLinksProps) {
  const t = useMessages();
  const listen = useListenLinks(links);
  if (!listen) return null;
  return (
    <div className="grid justify-items-start gap-1">
      <div className="flex flex-wrap gap-2">
        {listen.actions.map((action) => (
          <Button
            key={action.provider}
            variant="outline"
            disabled={listen.offline}
            aria-label={songTitle && action.nameFor(songTitle)}
            onClick={() => void action.open()}
          >
            <BrandIcon brand={action.provider} />
            {action.label}
          </Button>
        ))}
      </div>
      {listen.offline && <p className="text-sm text-muted-foreground">{t.media.needsNetwork}</p>}
      {listen.failure && (
        <p role="alert" className="field-error">
          {listen.failure}
        </p>
      )}
    </div>
  );
}
