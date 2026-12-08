'use client';

import { availableLinks, mediaProviderLabels, type SongLinks } from '@missa/domain';
import { useState } from 'react';
import { useOpenLink } from '../platform/services';
import { useIsOnline } from '../platform/use-is-online';

export const MEDIA_NEEDS_NETWORK = 'A mídia precisa de internet.';

/**
 * As ações para ouvir uma música; `null` quando ela não tem link. Falhar não afeta a leitura:
 * só aparece a explicação.
 */
export function useListenLinks(links: SongLinks | undefined) {
  const openLink = useOpenLink();
  const online = useIsOnline();
  const [failure, setFailure] = useState<string | null>(null);
  const available = availableLinks(links);
  if (available.length === 0) return null;

  return {
    offline: !online,
    failure,
    actions: available.map(({ provider, url }) => {
      const service = mediaProviderLabels[provider];
      return {
        provider,
        label: `Abrir no ${service}`,
        open: async () => {
          if (!online) return;
          setFailure(null);
          try {
            await openLink(url);
          } catch {
            setFailure(`Não foi possível abrir o ${service}. Tente de novo.`);
          }
        },
      };
    }),
  };
}
