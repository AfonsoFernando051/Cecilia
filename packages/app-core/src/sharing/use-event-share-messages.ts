import type { MinistryEvent } from '@missa/domain';
import { useClock, useMessages } from '../platform/services';
import { eventInvitationMessage, setlistShareMessage } from './share-messages';

/** Os textos que acompanham os links de um evento, com o relógio e o idioma do app. */
export function useEventShareMessages() {
  const t = useMessages();
  const clock = useClock();
  return {
    invitation: (event: MinistryEvent) => eventInvitationMessage(event, clock(), t),
    setlist: (event: MinistryEvent) => setlistShareMessage(event, clock(), t),
  };
}
