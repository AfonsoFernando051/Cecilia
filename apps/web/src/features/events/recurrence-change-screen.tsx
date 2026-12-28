'use client';

import {
  eventTimezoneOptions,
  formatDayAndMonth,
  recurrenceChangeValuesOf,
  useEventEditing,
  useMessages,
  useRecurrence,
  useRecurrenceChange,
  type RecurrenceChangeResult,
  type RecurrenceChangeValues,
} from '@missa/app-core';
import { ApiError } from '@missa/api-client';
import type { EventRecurrence, MinistryEvent } from '@missa/domain';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
import { useFocusFirstInvalid } from '../../components/ui/use-focus-first-invalid';
import { LocationField } from './location-field';
import { RepeatFields } from './repeat-fields';

/** "Esta e as seguintes": muda a repetição a partir da data aberta (BR43). */
export function RecurrenceChangeScreen({ eventId }: { eventId: string }) {
  const t = useMessages();
  const editing = useEventEditing(eventId);
  const event = editing.state === 'ready' ? editing.event : undefined;
  const recurrence = useRecurrence(event?.recurrenceId);
  const back = `/events/${eventId}`;
  const header = (
    <PageHeader
      eyebrow={editing.state === 'ready' ? editing.ministryName : undefined}
      title={t.events.recurrence.changeTitle}
    />
  );
  if (editing.state === 'loading') return <LoadingState label={t.events.loading} />;
  if (editing.state === 'error')
    return <ErrorState error={editing.error} onRetry={editing.retry} />;
  if (editing.state === 'forbidden') return <ErrorState error={new ApiError('forbidden')} />;
  if (editing.state === 'cancelled') {
    return (
      <EmptyState
        title={t.events.cancelledTitle}
        message={t.events.cancelledMessage}
        action={<ButtonLink href={back}>{t.events.back}</ButtonLink>}
      />
    );
  }
  if (recurrence.isError) {
    return <ErrorState error={recurrence.error} onRetry={() => void recurrence.refetch()} />;
  }
  if (editing.event.recurrenceId && recurrence.isPending) {
    return <LoadingState label={t.events.loading} />;
  }
  if (!recurrence.data || recurrence.data.endedAt !== null) {
    return (
      <>
        {header}
        <EmptyState
          title={t.events.recurrence.changeTitle}
          message={t.events.recurrence.endedNotice}
          action={<ButtonLink href={back}>{t.events.back}</ButtonLink>}
        />
      </>
    );
  }
  return (
    <>
      {header}
      <RecurrenceChangeForm
        // Outra versão da regra reinicia o formulário.
        key={recurrence.data.version}
        event={editing.event}
        recurrence={recurrence.data}
      />
    </>
  );
}

function RecurrenceChangeForm({
  event,
  recurrence,
}: {
  event: MinistryEvent;
  recurrence: EventRecurrence;
}) {
  const t = useMessages();
  const words = t.events.recurrence;
  const router = useRouter();
  const changing = useRecurrenceChange(event, recurrence);
  const { fromDate, errors, failure, pending } = changing;
  const [values, setValues] = useState(() => recurrenceChangeValuesOf(recurrence, fromDate));
  const [done, setDone] = useState<RecurrenceChangeResult | null>(null);
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();
  const back = `/events/${event.id}`;
  const set =
    (field: Exclude<keyof RecurrenceChangeValues, 'repeat'>) =>
    (input: { currentTarget: { value: string } }) =>
      setValues((current) => ({ ...current, [field]: input.currentTarget.value }));

  const onSubmit = async (submitted: FormEvent) => {
    submitted.preventDefault();
    const result = await changing.change(values);
    if (!result) return focusFirstInvalid();
    // Sem datas que ficaram avulsas, não há o que contar: volta direto (BR43).
    if (result.releasedCount === 0) return router.replace(result.kept ? back : '/events');
    setDone(result);
  };

  if (done) {
    return (
      <div className="grid justify-items-start gap-4">
        <StatusMessage>
          {words.changed} {words.released(done.releasedCount)}
        </StatusMessage>
        <ButtonLink href={done.kept ? back : '/events'}>
          {done.kept ? t.events.back : t.events.upcomingList}
        </ButtonLink>
      </div>
    );
  }

  return (
    <form ref={formRef} className="grid max-w-md gap-4" onSubmit={onSubmit} noValidate>
      <p className="notice">{words.changeFrom(formatDayAndMonth(fromDate, t))}</p>
      <TextField
        label={t.events.title}
        value={values.title}
        onChange={set('title')}
        error={errors.title}
      />
      <TextField
        label={t.events.time}
        type="time"
        value={values.time}
        onChange={set('time')}
        error={errors.time}
      />
      <RepeatFields
        date={fromDate}
        values={values.repeat}
        errors={errors.repeat}
        onChange={(repeat) => setValues((current) => ({ ...current, repeat }))}
        withoutNone
      />
      <SelectField label={t.events.timezone} value={values.timezone} onChange={set('timezone')}>
        {eventTimezoneOptions(recurrence.timezone, t).map((zone) => (
          <option key={zone.value} value={zone.value}>
            {zone.label}
          </option>
        ))}
      </SelectField>
      <LocationField
        ministryId={event.ministryId}
        value={values.location}
        onChange={(location) => setValues((current) => ({ ...current, location }))}
        error={errors.location}
      />
      {changing.asksRosterAgain(values) && (
        <p role="status" className="notice">
          {words.asksRosterAgain}
        </p>
      )}
      {failure !== null && <ErrorState error={failure} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? words.savingChange : words.saveChange}
        </Button>
        <ButtonLink variant="outline" href={back}>
          {t.events.discardChanges}
        </ButtonLink>
      </div>
    </form>
  );
}
