import { ApiError } from '@missa/api-client';
import {
  conversionValues,
  preparedEventValues,
  useMessages,
  useRehearsalConversion,
  type RehearsalConversion,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Body, Strong } from '../../ui/text';
import { EventForm } from './event-form';

type Prepared = Extract<RehearsalConversion, { state: 'ready' | 'blocked' }>;
type Unprepared = Exclude<RehearsalConversion, Prepared>;

/** Volta à tela do ensaio, que já está na pilha quando se veio dela. */
function useLeave(eventId: string) {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/events/${eventId}`);
  };
}

/** Transforma o ensaio na missa, no retiro ou no casamento que ele prepara (BR77). */
export function ConvertRehearsalScreen({ eventId }: { eventId: string }) {
  const t = useMessages();
  const conversion = useRehearsalConversion(eventId);
  if (conversion.state !== 'ready' && conversion.state !== 'blocked') {
    return <UnpreparedScreen eventId={eventId} conversion={conversion} />;
  }
  return (
    <Screen
      title={t.events.conversion.convert[conversion.type]}
      eyebrow={conversion.ministryName}
      back
    >
      <ConversionContent conversion={conversion} />
    </Screen>
  );
}

function ConversionContent({ conversion }: { conversion: Prepared }) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  const { event, type } = conversion;
  const leave = useLeave(event.id);
  const words = t.events.conversion;
  const createInstead = (
    <Button
      label={words.create[type]}
      variant="outline"
      onPress={() => router.replace(`/events/new?rehearsal=${event.id}`)}
    />
  );
  if (conversion.state === 'blocked') {
    return (
      <EmptyState
        title={words.refusedTitle}
        message={`${words.refusals[conversion.reason] ?? ''} ${words.keepRehearsal}`}
        action={createInstead}
      />
    );
  }
  return (
    <>
      <View style={{ gap: spacing[1] }}>
        <Strong>{words.warning[type]}</Strong>
        <Body>{words.keeps}</Body>
        {conversion.guestCount > 0 && <Body>{words.guests(conversion.guestCount)}</Body>}
        <Body>{words.keepRehearsal}</Body>
      </View>
      {createInstead}
      <EventForm
        // Recarregar traz outra versão e reinicia o formulário.
        key={event.version}
        target={{ kind: 'conversion', event }}
        initial={conversionValues(event, type)}
        items={conversion.items}
        submitLabel={words.convert[type]}
        pendingLabel={words.converting}
        onSaved={leave}
        onReload={conversion.reload}
      />
    </>
  );
}

/** Cria a missa, o retiro ou o casamento que o ensaio prepara, sem mudar o ensaio (BR77). */
export function PreparedEventScreen({ rehearsalId }: { rehearsalId: string }) {
  const conversion = useRehearsalConversion(rehearsalId);
  return conversion.state === 'ready' || conversion.state === 'blocked' ? (
    <PreparedEventForm {...conversion} />
  ) : (
    <UnpreparedScreen eventId={rehearsalId} conversion={conversion} />
  );
}

function PreparedEventForm({ event, type, items, ministryName }: Prepared) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  // O repertório só entra no tipo de evento que o ensaio preparou.
  const createdPath = (created: MinistryEvent) =>
    created.type === type
      ? `/events/${created.id}?from=${encodeURIComponent(event.id)}`
      : `/events/${created.id}`;
  return (
    <Screen title={t.events.conversion.create[type]} eyebrow={ministryName} back>
      <View style={{ gap: spacing[1] }}>
        <Strong>{t.events.conversion.fromRehearsal(event.title)}</Strong>
        <Body>{t.events.conversion.createHint}</Body>
        <Body>{t.events.duplicate.typeNotice(t.eventTypes[type].toLowerCase())}</Body>
      </View>
      <EventForm
        target={{ kind: 'new', ministryId: event.ministryId }}
        initial={preparedEventValues(event, type)}
        items={items}
        submitLabel={t.events.create}
        pendingLabel={t.events.creating}
        onSaved={(created) => router.replace(createdPath(created))}
      />
    </Screen>
  );
}

function UnpreparedScreen({ eventId, conversion }: { eventId: string; conversion: Unprepared }) {
  const t = useMessages();
  return (
    <Screen title={t.eventTypes.rehearsal} back>
      <UnpreparedContent conversion={conversion} onLeave={useLeave(eventId)} />
    </Screen>
  );
}

function UnpreparedContent({
  conversion,
  onLeave,
}: {
  conversion: Unprepared;
  onLeave: () => void;
}) {
  const t = useMessages();
  const back = <Button label={t.events.back} onPress={onLeave} />;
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
