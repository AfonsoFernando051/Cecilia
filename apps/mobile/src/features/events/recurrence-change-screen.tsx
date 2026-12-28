import { ApiError } from '@missa/api-client';
import {
  eventTimezoneOptions,
  formatDayAndMonth,
  recurrenceChangeValuesOf,
  useEventEditing,
  useMessages,
  useRecurrence,
  useRecurrenceChange,
  type EventEditing,
  type RecurrenceChangeResult,
  type RecurrenceChangeValues,
} from '@missa/app-core';
import type { EventRecurrence, MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { TimeField } from '../../ui/time-field';
import { LocationField } from './location-field';
import { RepeatFields } from './repeat-fields';

/** "Esta e as seguintes": muda a repetição a partir da data aberta (BR43). */
export function RecurrenceChangeScreen({ eventId }: { eventId: string }) {
  const t = useMessages();
  const editing = useEventEditing(eventId);
  return (
    <Screen
      title={t.events.recurrence.changeTitle}
      eyebrow={editing.state === 'ready' ? editing.ministryName : undefined}
      back
    >
      <ChangeContent eventId={eventId} editing={editing} />
    </Screen>
  );
}

function ChangeContent({ eventId, editing }: { eventId: string; editing: EventEditing }) {
  const t = useMessages();
  const router = useRouter();
  const event = editing.state === 'ready' ? editing.event : undefined;
  const recurrence = useRecurrence(event?.recurrenceId);
  const back = () => router.replace(`/events/${eventId}`);
  switch (editing.state) {
    case 'loading':
      return <LoadingState label={t.events.loading} />;
    case 'error':
      return <ErrorState error={editing.error} onRetry={editing.retry} />;
    case 'forbidden':
      return <ErrorState error={new ApiError('forbidden')} />;
    case 'cancelled':
      return (
        <EmptyState
          title={t.events.cancelledTitle}
          message={t.events.cancelledMessage}
          action={<Button label={t.events.back} onPress={back} />}
        />
      );
    case 'ready':
      if (recurrence.isError) {
        return <ErrorState error={recurrence.error} onRetry={() => void recurrence.refetch()} />;
      }
      if (editing.event.recurrenceId && recurrence.isPending) {
        return <LoadingState label={t.events.loading} />;
      }
      if (!recurrence.data || recurrence.data.endedAt !== null) {
        return (
          <EmptyState
            title={t.events.recurrence.changeTitle}
            message={t.events.recurrence.endedNotice}
            action={<Button label={t.events.back} onPress={back} />}
          />
        );
      }
      return (
        <ChangeForm
          // Outra versão da regra reinicia o formulário.
          key={recurrence.data.version}
          event={editing.event}
          recurrence={recurrence.data}
        />
      );
  }
}

function ChangeForm({ event, recurrence }: { event: MinistryEvent; recurrence: EventRecurrence }) {
  const t = useMessages();
  const words = t.events.recurrence;
  const router = useRouter();
  const changing = useRecurrenceChange(event, recurrence);
  const { fromDate, errors, failure, pending } = changing;
  const [values, setValues] = useState(() => recurrenceChangeValuesOf(recurrence, fromDate));
  const [done, setDone] = useState<RecurrenceChangeResult | null>(null);
  const set =
    <Field extends keyof RecurrenceChangeValues>(field: Field) =>
    (value: RecurrenceChangeValues[Field]) =>
      setValues((current) => ({ ...current, [field]: value }));
  const leave = (kept: MinistryEvent | null) =>
    router.replace(kept ? `/events/${event.id}` : '/events');

  const save = async () => {
    const result = await changing.change(values);
    if (!result) return;
    // Sem datas que ficaram avulsas, não há o que contar: volta direto (BR43).
    if (result.releasedCount === 0) leave(result.kept);
    else setDone(result);
  };

  if (done) {
    return (
      <>
        <StatusMessage>{`${words.changed} ${words.released(done.releasedCount)}`}</StatusMessage>
        <Button
          label={done.kept ? t.events.back : t.events.upcomingList}
          onPress={() => leave(done.kept)}
        />
      </>
    );
  }

  return (
    <>
      <Muted>{words.changeFrom(formatDayAndMonth(fromDate, t))}</Muted>
      <TextField
        label={t.events.title}
        value={values.title}
        onChangeText={set('title')}
        error={errors.title}
      />
      <TimeField
        label={t.events.time}
        value={values.time}
        onChange={set('time')}
        error={errors.time}
      />
      <RepeatFields
        date={fromDate}
        timezone={values.timezone}
        values={values.repeat}
        errors={errors.repeat}
        onChange={set('repeat')}
        withoutNone
      />
      <SelectField
        label={t.events.timezone}
        value={values.timezone}
        options={eventTimezoneOptions(recurrence.timezone, t)}
        onChange={set('timezone')}
      />
      <LocationField
        ministryId={event.ministryId}
        value={values.location}
        onChange={set('location')}
        error={errors.location}
      />
      {changing.asksRosterAgain(values) && (
        <Muted accessibilityLiveRegion="polite">{words.asksRosterAgain}</Muted>
      )}
      {failure !== null && <ErrorState error={failure} />}
      <Button
        label={pending ? words.savingChange : words.saveChange}
        disabled={pending}
        onPress={() => void save()}
      />
    </>
  );
}
