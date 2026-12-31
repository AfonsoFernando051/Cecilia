'use client';

import { useMessages } from '@missa/app-core';
import type { SetlistItem } from '@missa/domain';
import { Music } from 'lucide-react';
import { ButtonLink } from '../../components/ui/button';
import { ASKS_ON_ITS_OWN } from './leave-guard';
import { useSongNavigation } from './song-navigation';

/** Abre o modo músico só com as músicas deste momento (BR82). Sem música publicada, não aparece. */
export function PlayMoment({ name, items }: { name: string; items: readonly SetlistItem[] }) {
  const t = useMessages();
  const { momentPath, onLeave } = useSongNavigation();
  const path = momentPath(items);
  if (path === null) return null;
  return (
    <ButtonLink
      href={path}
      variant="outline"
      size="sm"
      aria-label={t.setlist.playMomentOf(name)}
      {...ASKS_ON_ITS_OWN}
      onClick={(click) => onLeave(path, click)}
    >
      <Music aria-hidden size={16} />
      {t.setlist.playMoment}
    </ButtonLink>
  );
}
