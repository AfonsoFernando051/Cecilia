import type { InvitationPreview } from '@missa/api-client';
import { useMessages } from '@missa/app-core';
import { View } from 'react-native';
import { Button } from '../../ui/button';
import { AlertMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';

/** O convite aberto: qual é o ministério, com que papel, e a pessoa decide se entra (BR49). */
export function InvitationDecision({
  preview,
  pending,
  error,
  onJoin,
  onDismiss,
}: {
  preview: InvitationPreview;
  pending: boolean;
  error: string | null;
  onJoin: () => void;
  onDismiss: () => void;
}) {
  const t = useMessages().joining;
  const { ministry, roleName, alreadyMember } = preview;
  return (
    <View style={{ gap: 12 }}>
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        <Heading>
          {alreadyMember ? t.alreadyMember(ministry.name) : t.invitedTo(ministry.name)}
        </Heading>
        {!alreadyMember && <Muted>{t.invitedAs(roleName)}</Muted>}
      </View>
      {error && <AlertMessage>{error}</AlertMessage>}
      <Button
        label={alreadyMember ? t.openMinistry : pending ? t.joiningMinistry : t.joinMinistry}
        disabled={pending}
        onPress={onJoin}
      />
      {!alreadyMember && (
        <Button label={t.notNow} variant="outline" disabled={pending} onPress={onDismiss} />
      )}
    </View>
  );
}
