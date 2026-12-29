'use client';

import { useListenLinks, useMessages } from '@missa/app-core';
import type { SongLinks } from '@missa/domain';
import { Play } from 'lucide-react';
import { ActionMenu, ActionMenuItem } from './action-menu';
import { BrandIcon } from './brand/brand-icon';

interface ListenMenuProps {
  readonly links: SongLinks | undefined;
  readonly songTitle: string;
}

/**
 * Um só "Ouvir" por música nas listas: os serviços com gravação ficam atrás dele. Nada aparece
 * quando a música não tem link (BR19).
 */
export function ListenMenu({ links, songTitle }: ListenMenuProps) {
  const t = useMessages();
  const listen = useListenLinks(links);
  if (!listen) return null;
  return (
    <div className="grid justify-items-start gap-1">
      <ActionMenu
        label={t.media.listenTo(songTitle)}
        variant="outline"
        align="start"
        disabled={listen.offline}
        trigger={
          <>
            <Play aria-hidden className="size-4" />
            {t.media.listen}
          </>
        }
      >
        {listen.actions.map((action) => (
          <ActionMenuItem
            key={action.provider}
            icon={<BrandIcon brand={action.provider} />}
            onSelect={() => void action.open()}
          >
            {action.label}
          </ActionMenuItem>
        ))}
      </ActionMenu>
      {listen.offline && <p className="text-sm text-muted-foreground">{t.media.needsNetwork}</p>}
      {listen.failure && (
        <p role="alert" className="field-error">
          {listen.failure}
        </p>
      )}
    </div>
  );
}
