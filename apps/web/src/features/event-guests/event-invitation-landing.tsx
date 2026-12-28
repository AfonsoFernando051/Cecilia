'use client';

import type { EventInvitationPreview } from '@missa/api-client';
import {
  eventInvitationCodeFromFragment,
  formatEventHours,
  useEventInvitation,
  useFormatEventDate,
  useMessages,
  useSession,
} from '@missa/app-core';
import { Clock, MapPin, Tag } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { AuthFrame } from '../auth/auth-frame';
import { SignInScreen, SignUpScreen } from '../auth/auth-screens';
import { useLocationFragment } from '../session/use-location-fragment';

/**
 * Onde o convite para tocar num evento chega (BR62). Qualquer pessoa vê para o que foi convidada;
 * para aceitar, entra ou cria a conta aqui mesmo, e o código continua no fragmento do endereço.
 */
export function EventInvitationLanding() {
  const fragment = useLocationFragment();
  const t = useMessages();
  if (fragment === null) {
    return (
      <AuthFrame title={t.eventInvite.received}>
        <p role="status">{t.eventInvite.opening}</p>
      </AuthFrame>
    );
  }
  return <InvitationFlow key={fragment} code={eventInvitationCodeFromFragment(fragment)} />;
}

function InvitationFlow({ code }: { code: string | null }) {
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
    <AuthFrame title={t.eventInvite.received}>
      {session.status === 'error' && <ErrorState error={session.error} onRetry={session.retry} />}
      {!preview && !error && <p role="status">{t.eventInvite.opening}</p>}
      {preview && <InvitedEvent preview={preview} />}
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
      {!preview && error && code && (
        <Button variant="outline" onClick={invitation.retry}>
          {t.eventInvite.retry}
        </Button>
      )}
      {preview && visiting && (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">{t.eventInvite.needsAccount}</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setAccess('sign-in')}>{t.eventInvite.signIn}</Button>
            <Button variant="outline" onClick={() => setAccess('sign-up')}>
              {t.eventInvite.signUp}
            </Button>
          </div>
        </div>
      )}
      {preview && session.status === 'signed-in' && (
        <div className="flex flex-wrap gap-3">
          <Button disabled={invitation.accepting} onClick={invitation.accept}>
            {invitation.accepting ? t.eventInvite.accepting : t.eventInvite.accept}
          </Button>
          <Button
            variant="outline"
            disabled={invitation.accepting}
            onClick={() => router.replace('/')}
          >
            {t.eventInvite.notNow}
          </Button>
        </div>
      )}
    </AuthFrame>
  );
}

/** Para o que a pessoa foi convidada, antes de decidir. */
function InvitedEvent({ preview: { host, event } }: { preview: EventInvitationPreview }) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const details = [
    { icon: Clock, text: formatEventHours(event.startsAt, event.timezone, event.endTime, t) },
    { icon: Tag, text: t.eventTypes[event.type] },
    { icon: MapPin, text: event.location },
  ];
  return (
    <div className="grid gap-4">
      <p>{t.eventInvite.invitedBy(host.name)}</p>
      <div className="grid gap-2 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl wrap-anywhere">{event.title}</h2>
        <p className="text-[15px] font-semibold">
          {formatDate(event.startsAt, event.timezone, event.endDate)}
        </p>
        <ul className="grid gap-1 text-sm text-muted-foreground">
          {details.map(({ icon: Icon, text }) => (
            <li key={text} className="flex min-w-0 items-start gap-1.5">
              <Icon aria-hidden size={16} className="mt-0.5 shrink-0 text-primary" />
              <span className="min-w-0 wrap-anywhere">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-muted-foreground">{t.eventInvite.whatYouGet}</p>
    </div>
  );
}
