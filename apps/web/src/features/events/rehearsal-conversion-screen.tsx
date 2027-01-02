'use client';

import {
  conversionValues,
  preparedEventValues,
  useMessages,
  useRehearsalConversion,
  type RehearsalConversion,
} from '@missa/app-core';
import { ApiError } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { EventForm } from './event-form';

type Prepared = Extract<RehearsalConversion, { state: 'ready' | 'blocked' }>;

const createPath = (rehearsal: MinistryEvent) =>
  `/events/new?rehearsal=${encodeURIComponent(rehearsal.id)}`;

/** Transforma o ensaio na missa, no retiro ou no casamento que ele prepara (BR77). */
export function ConvertRehearsalScreen({ eventId }: { eventId: string }) {
  const t = useMessages();
  const router = useRouter();
  const conversion = useRehearsalConversion(eventId);
  if (conversion.state !== 'ready' && conversion.state !== 'blocked') {
    return <Unprepared eventId={eventId} conversion={conversion} />;
  }
  const words = t.events.conversion;
  const { event, type } = conversion;
  const back = `/events/${eventId}`;
  return (
    <>
      <PageHeader eyebrow={conversion.ministryName} title={words.convert[type]} />
      {conversion.state === 'blocked' ? (
        <EmptyState
          title={words.refusedTitle}
          message={`${words.refusals[conversion.reason] ?? ''} ${words.keepRehearsal}`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <ButtonLink href={createPath(event)}>{words.create[type]}</ButtonLink>
              <ButtonLink variant="outline" href={back}>
                {t.events.back}
              </ButtonLink>
            </div>
          }
        />
      ) : (
        <>
          <div className="notice notice-warning mb-4 grid gap-1">
            <p className="font-semibold">{words.warning[type]}</p>
            <p>{words.keeps}</p>
            {conversion.guestCount > 0 && <p>{words.guests(conversion.guestCount)}</p>}
            <p>{words.keepRehearsal}</p>
          </div>
          <EventForm
            // Recarregar traz outra versão e reinicia o formulário.
            key={event.version}
            target={{ kind: 'conversion', event }}
            initial={conversionValues(event, type)}
            items={conversion.items}
            submitLabel={words.convert[type]}
            pendingLabel={words.converting}
            onSaved={() => router.replace(back)}
            onReload={conversion.reload}
            secondaryAction={
              <>
                <ButtonLink variant="outline" href={createPath(event)}>
                  {words.create[type]}
                </ButtonLink>
                <ButtonLink variant="outline" href={back}>
                  {t.common.cancel}
                </ButtonLink>
              </>
            }
          />
        </>
      )}
    </>
  );
}

/** Cria a missa, o retiro ou o casamento que o ensaio prepara, sem mudar o ensaio (BR77). */
export function PreparedEventScreen({ rehearsalId }: { rehearsalId: string }) {
  const conversion = useRehearsalConversion(rehearsalId);
  return conversion.state === 'ready' || conversion.state === 'blocked' ? (
    <PreparedEventForm {...conversion} />
  ) : (
    <Unprepared eventId={rehearsalId} conversion={conversion} />
  );
}

function PreparedEventForm({ event, type, items, ministryName }: Prepared) {
  const t = useMessages();
  const router = useRouter();
  // O repertório só entra no tipo de evento que o ensaio preparou.
  const createdPath = (created: MinistryEvent) =>
    created.type === type
      ? `/events/${created.id}?from=${encodeURIComponent(event.id)}`
      : `/events/${created.id}`;
  return (
    <>
      <PageHeader eyebrow={ministryName} title={t.events.conversion.create[type]} />
      <div className="notice mb-4">
        <p className="font-semibold">{t.events.conversion.fromRehearsal(event.title)}</p>
        <p>{t.events.conversion.createHint}</p>
        <p>{t.events.duplicate.typeNotice(t.eventTypes[type].toLowerCase())}</p>
      </div>
      <EventForm
        target={{ kind: 'new', ministryId: event.ministryId }}
        initial={preparedEventValues(event, type)}
        items={items}
        submitLabel={t.events.create}
        pendingLabel={t.events.creating}
        onSaved={(created) => router.push(createdPath(created))}
      />
    </>
  );
}

function Unprepared({
  eventId,
  conversion,
}: {
  eventId: string;
  conversion: Exclude<RehearsalConversion, Prepared>;
}) {
  const t = useMessages();
  const back = <ButtonLink href={`/events/${eventId}`}>{t.events.back}</ButtonLink>;
  switch (conversion.state) {
    case 'loading':
      return <LoadingState label={t.events.loading} />;
    case 'error':
      return <ErrorState error={conversion.error} onRetry={conversion.retry} />;
    case 'forbidden':
      return <ErrorState error={new ApiError('forbidden')} />;
    case 'cancelled':
      return (
        <EmptyState
          title={t.events.cancelledTitle}
          message={t.events.cancelledMessage}
          action={back}
        />
      );
    case 'without-moments':
      return (
        <EmptyState
          title={t.events.conversion.withoutMomentsTitle}
          message={t.events.conversion.withoutMomentsMessage}
          action={back}
        />
      );
  }
}
