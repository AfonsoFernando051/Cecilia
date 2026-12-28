import type { EventInvitationPreview } from '@missa/api-client';
import {
  formatEventHours,
  useEventInvitation,
  useFormatEventDate,
  useMessages,
  useSession,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { AlertMessage, ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { SignInScreen } from '../auth/sign-in-screen';
import { SignUpScreen } from '../auth/sign-up-screen';

/**
 * O convite para tocar num evento (BR62). Qualquer pessoa vê para o que foi convidada; para
 * aceitar, entra ou cria a conta aqui mesmo, sem perder o link.
 */
export function EventInvitationScreen({ code }: { code: string | null }) {
  const t = useMessages();
  const router = useRouter();
  const session = useSession();
  const [access, setAccess] = useState<'sign-in' | 'sign-up' | null>(null);
  const invitation = useEventInvitation(code, (event) => router.replace(`/events/${event.id}`));

  const visiting = session.status === 'signed-out';
  if (visiting && access) {
    return access === 'sign-up' ? (
      <SignUpScreen onSignIn={() => setAccess('sign-in')} />
    ) : (
      <SignInScreen onCreateAccount={() => setAccess('sign-up')} />
    );
  }
  const { preview, error } = invitation;
  return (
    <Screen title={t.eventInvite.received} back onBack={() => router.replace('/')}>
      {session.status === 'error' && <ErrorState error={session.error} onRetry={session.retry} />}
      {!preview && !error && <LoadingState label={t.eventInvite.opening} />}
      {preview && <InvitedEvent preview={preview} />}
      {error && <AlertMessage>{error}</AlertMessage>}
      {!preview && error && code && (
        <Button label={t.eventInvite.retry} variant="outline" onPress={invitation.retry} />
      )}
      {preview && visiting && (
        <>
          <Muted>{t.eventInvite.needsAccount}</Muted>
          <Button label={t.eventInvite.signIn} onPress={() => setAccess('sign-in')} />
          <Button
            label={t.eventInvite.signUp}
            variant="outline"
            onPress={() => setAccess('sign-up')}
          />
        </>
      )}
      {preview && session.status === 'signed-in' && (
        <>
          <Button
            label={invitation.accepting ? t.eventInvite.accepting : t.eventInvite.accept}
            disabled={invitation.accepting}
            onPress={invitation.accept}
          />
          <Button
            label={t.eventInvite.notNow}
            variant="outline"
            disabled={invitation.accepting}
            onPress={() => router.replace('/')}
          />
        </>
      )}
    </Screen>
  );
}

/** Para o que a pessoa foi convidada, antes de decidir. */
function InvitedEvent({ preview: { host, event } }: { preview: EventInvitationPreview }) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  return (
    <>
      <Body>{t.eventInvite.invitedBy(host.name)}</Body>
      <Panel>
        <Heading>{event.title}</Heading>
        <Strong>{formatDate(event.startsAt, event.timezone, event.endDate)}</Strong>
        <Muted>
          {formatEventHours(event.startsAt, event.timezone, event.endTime, t)} ·{' '}
          {t.eventTypes[event.type]} · {event.location}
        </Muted>
      </Panel>
      <Muted>{t.eventInvite.whatYouGet}</Muted>
    </>
  );
}
