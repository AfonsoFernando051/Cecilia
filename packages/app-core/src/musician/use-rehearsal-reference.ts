'use client';

import { mediaProviderLabels, parseMediaReference } from '@missa/domain';
import { useState } from 'react';
import { useOpenLink } from '../platform/services';
import { useIsOnline } from '../platform/use-is-online';

export const MEDIA_NEEDS_NETWORK = 'A mídia precisa de internet.';

/**
 * A ação do Modo ensaio para o item em tela; `null` sem um link aceito. Falhar não afeta a
 * leitura: só aparece a explicação.
 */
export function useRehearsalReference(referenceUrl: string | null | undefined) {
  const openLink = useOpenLink();
  const online = useIsOnline();
  const [failed, setFailed] = useState(false);
  const reference = referenceUrl ? parseMediaReference(referenceUrl) : null;
  if (!reference) return null;
  const service = mediaProviderLabels[reference.provider];

  return {
    label: `Abrir no ${service}`,
    offline: !online,
    failure: failed ? `Não foi possível abrir o ${service}. Tente de novo.` : null,
    open: async () => {
      if (!online) return;
      setFailed(false);
      try {
        await openLink(reference.url);
      } catch {
        setFailed(true);
      }
    },
  };
}
