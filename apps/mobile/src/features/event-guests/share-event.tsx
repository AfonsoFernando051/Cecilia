import {
  eventInvitationLink,
  useCanInviteTo,
  useEventShareMessages,
  useEventSharing,
  useMessages,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { AlertMessage, LoadingState } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';
import { ShareDestinations, shareOrigin } from '../shared-setlists/share-destinations';

/**
 * O ícone de compartilhar no cartão do evento (BR62). Quem o mostra já conferiu que a pessoa
 * gerencia eventos; ele some do evento cancelado ou finalizado.
 */
export function ShareEventButton({ event }: { event: MinistryEvent }) {
  const t = useMessages();
  const sharing = useEventSharing(event);
  const canInvite = useCanInviteTo(event);
  const [open, setOpen] = useState(false);
  if (!canInvite) return null;
  return (
    <>
      <Button
        label={t.eventInvite.shareNamed(event.title)}
        icon={Share2}
        iconOnly
        variant="ghost"
        onPress={() => {
          setOpen(true);
          sharing.open();
        }}
      />
      {open && <ShareEventSheet event={event} sharing={sharing} onClose={() => setOpen(false)} />}
    </>
  );
}

/** O link do convite, os destinos dele e quem já aceitou. */
export function ShareEventSheet({
  event,
  sharing,
  onClose,
}: {
  event: MinistryEvent;
  sharing: ReturnType<typeof useEventSharing>;
  onClose: () => void;
}) {
  const words = useMessages().eventInvite;
  const shareMessages = useEventShareMessages();
  const { spacing } = useTheme();
  const origin = shareOrigin();
  const link = origin && sharing.code && eventInvitationLink(origin, sharing.code);
  return (
    <BottomSheet title={words.share} onClose={onClose} testID="share-event">
      <View style={{ gap: spacing[3] }}>
        <Body>{words.intro}</Body>
        {link ? (
          <>
            <Muted selectable accessibilityLabel={words.linkLabel}>
              {link}
            </Muted>
            <Muted>{words.note}</Muted>
            <ShareDestinations
              link={link}
              message={shareMessages.invitation(event)}
              copyLabel={words.copyLink}
              shareLabel={words.shareLink}
            />
          </>
        ) : sharing.pending ? (
          <LoadingState label={words.creating} />
        ) : (
          <Button label={words.newLink} onPress={() => void sharing.createLink()} />
        )}
        {sharing.failure && <AlertMessage>{sharing.failure}</AlertMessage>}
        <Strong accessibilityRole="header">{words.guests}</Strong>
        {sharing.guests.length === 0 && <Muted>{words.noGuests}</Muted>}
        {sharing.guests.map(({ userId, displayName }) => (
          <View
            key={userId}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}
          >
            <Body style={{ flex: 1 }}>{displayName}</Body>
            <Button
              label={words.remove}
              accessibilityLabel={words.removeNamed(displayName)}
              variant="ghost"
              disabled={sharing.pending}
              onPress={() => void sharing.remove(userId)}
            />
          </View>
        ))}
        {sharing.activeLinks > 0 && (
          <>
            <Button
              label={words.stop}
              variant="outline"
              disabled={sharing.pending}
              onPress={() => void sharing.stopLinks()}
            />
            <Muted>{words.stopNote}</Muted>
          </>
        )}
      </View>
    </BottomSheet>
  );
}
