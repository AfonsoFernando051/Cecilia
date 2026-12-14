import { isApiError } from '@missa/api-client';
import {
  eventTimezoneOptions,
  localDateOf,
  useClock,
  useEventSubmission,
  useFeatures,
  useLiturgicalDay,
  type EventFormValues,
  type EventTarget,
  useMessages,
} from '@missa/app-core';
import { EVENT_TYPES, followsLiturgicalCalendar, type MinistryEvent } from '@missa/domain';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { DateField } from '../../ui/date-field';
import { SelectField } from '../../ui/select-field';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { TimeField } from '../../ui/time-field';
import { LiturgicalDaySummary } from '../calendar/liturgical-day';
import { LocationField } from './location-field';

interface EventFormProps {
  readonly target: EventTarget;
  readonly initial: EventFormValues;
  readonly submitLabel: string;
  readonly pendingLabel: string;
  readonly onSaved: (event: MinistryEvent) => void;
  /** Oferecido quando o evento mudou em outro lugar. */
  readonly onReload?: () => void;
}

export function EventForm(props: EventFormProps) {
  const t = useMessages();
  const TYPES = EVENT_TYPES.map((value) => ({ value, label: t.eventTypes[value] }));
  const { target, initial, onSaved, onReload } = props;
  const [values, setValues] = useState(initial);
  const isRetreat = values.type === 'retreat';
  const { errors, failure, pending, submit } = useEventSubmission(target);
  const date = values.date || null;
  const today = localDateOf(useClock()().toISOString(), values.timezone);
  const features = useFeatures();
  // Só a missa segue o dia litúrgico (BR32).
  const liturgical = features.liturgy && followsLiturgicalCalendar(values.type);
  const day = useLiturgicalDay(liturgical ? date : null);
  const conflict = isApiError(failure) && failure.kind === 'conflict';

  const set =
    <Field extends keyof EventFormValues>(field: Field) =>
    (value: EventFormValues[Field]) =>
      setValues((current) => ({ ...current, [field]: value }));

  const save = async () => {
    const saved = await submit(values);
    if (saved) onSaved(saved);
  };

  return (
    <>
      {target.kind === 'new' ? (
        <SelectField
          label={t.events.type}
          value={values.type}
          options={TYPES}
          onChange={set('type')}
        />
      ) : (
        <>
          <Strong>{t.events.typeIs(t.eventTypes[values.type])}</Strong>
          <Muted>{t.events.typeFixed}</Muted>
        </>
      )}
      <TextField
        label={t.events.title}
        value={values.title}
        onChangeText={set('title')}
        error={errors.title}
      />
      <DateField
        label={isRetreat ? t.events.startDate : t.events.date}
        value={values.date}
        today={today}
        onChange={set('date')}
        error={errors.date}
      />
      <TimeField
        label={isRetreat ? t.events.startTime : t.events.time}
        value={values.time}
        onChange={set('time')}
        error={errors.time}
      />
      {isRetreat && (
        <>
          <DateField
            label={t.events.endDate}
            value={values.endDate}
            today={today}
            minDate={values.date || undefined}
            onChange={set('endDate')}
            error={errors.endDate}
          />
          <TimeField
            label={t.events.endTime}
            value={values.endTime}
            onChange={set('endTime')}
            error={errors.endTime}
          />
        </>
      )}
      <SelectField
        label={t.events.timezone}
        value={values.timezone}
        options={eventTimezoneOptions(initial.timezone, t)}
        onChange={set('timezone')}
      />
      <LocationField
        ministryId={target.kind === 'new' ? target.ministryId : target.event.ministryId}
        value={values.location}
        onChange={set('location')}
        error={errors.location}
      />
      {liturgical && (
        <>
          <Heading>{t.liturgy.day}</Heading>
          {date === null ? (
            <Muted>{t.liturgy.enterDate}</Muted>
          ) : day.isPending ? (
            <LoadingState label={t.liturgy.consulting} />
          ) : day.isError ? (
            <ErrorState error={day.error} />
          ) : (
            <LiturgicalDaySummary day={day.data ?? null} />
          )}
        </>
      )}
      {failure !== null && <ErrorState error={failure} />}
      {conflict && onReload && (
        <>
          <Button label={t.events.reload} variant="outline" onPress={onReload} />
          <Muted>{t.events.reloadWarning}</Muted>
        </>
      )}
      <Button
        label={pending ? props.pendingLabel : props.submitLabel}
        disabled={pending}
        onPress={() => void save()}
      />
    </>
  );
}
