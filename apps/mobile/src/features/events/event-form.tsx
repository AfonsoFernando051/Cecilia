import { isApiError } from '@missa/api-client';
import {
  chosenDays,
  eventTimezoneOptions,
  formatDayAndMonth,
  repeats,
  useEventDates,
  useEventSubmission,
  useExpiringAnswers,
  useFeatures,
  useLiturgicalDay,
  type EventFormValues,
  type EventTarget,
  useMessages,
} from '@missa/app-core';
import {
  EVENT_TYPES,
  followsLiturgicalCalendar,
  hasLeftoverGloria,
  isRecurringEventType,
  type MinistryEvent,
  type SetlistItem,
} from '@missa/domain';
import { useRef, useState } from 'react';
import type { TextInputInstance, ViewInstance } from 'react-native';
import { Button } from '../../ui/button';
import { SelectField } from '../../ui/select-field';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { useFocusFirstInvalid } from '../../ui/use-focus-first-invalid';
import { LiturgicalDaySummary } from '../calendar/liturgical-day';
import { EventDateFields, OtherDatesFields } from './event-date-fields';
import { LocationField } from './location-field';
import { RepeatFields } from './repeat-fields';

interface EventFormProps {
  readonly target: EventTarget;
  readonly initial: EventFormValues;
  /** As músicas que o evento já traz de um ensaio: avisa do Glória num dia sem ele (BR77). */
  readonly items?: readonly SetlistItem[];
  readonly submitLabel: string;
  readonly pendingLabel: string;
  readonly onSaved: (event: MinistryEvent) => void;
  /** Oferecido quando o evento mudou em outro lugar. */
  readonly onReload?: () => void;
}

export function EventForm(props: EventFormProps) {
  const t = useMessages();
  const TYPES = EVENT_TYPES.map((value) => ({ value, label: t.eventTypes[value] }));
  const { target, initial, items = [], onSaved, onReload } = props;
  const [values, setValues] = useState(initial);
  const { errors, failure, pending, submit } = useEventSubmission(target);
  const asksRosterAgain = useExpiringAnswers(target.kind === 'new' ? null : target.event, values);
  const features = useFeatures();
  // Só a missa segue o dia litúrgico (BR32).
  const liturgical = features.liturgy && followsLiturgicalCalendar(values.type);
  const conflict = isApiError(failure) && failure.kind === 'conflict';
  const isNew = target.kind === 'new';

  const set =
    <Field extends keyof EventFormValues>(field: Field) =>
    (value: EventFormValues[Field]) =>
      setValues((current) => ({ ...current, [field]: value }));

  const titleField = useRef<TextInputInstance>(null);
  const dateFields = {
    date: useRef<ViewInstance>(null),
    time: useRef<ViewInstance>(null),
    endDate: useRef<ViewInstance>(null),
    endTime: useRef<ViewInstance>(null),
  };
  const locationField = useRef<TextInputInstance>(null);
  // Na ordem da tela. A repetição e as outras datas só marcam a ordem: o foco não passa delas.
  const focusFirstInvalid = useFocusFirstInvalid([
    [titleField, errors.title],
    [dateFields.date, errors.date],
    [dateFields.time, errors.time],
    [dateFields.endDate, errors.endDate],
    [dateFields.endTime, errors.endTime],
    [null, errors.repeat && Object.keys(errors.repeat).length > 0],
    [null, (errors.otherDates?.size ?? 0) > 0],
    [locationField, errors.location],
  ]);

  const save = async () => {
    const saved = await submit(values);
    if (saved) onSaved(saved);
    else focusFirstInvalid();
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
          {target.kind === 'existing' && (
            <>
              <Muted>{t.events.typeFixed}</Muted>
              <OtherDatesNotice event={target.event} />
              {target.event.recurrenceId && <Muted>{t.events.recurrence.editOnlyThis}</Muted>}
            </>
          )}
        </>
      )}
      <TextField
        ref={titleField}
        label={t.events.title}
        value={values.title}
        onChangeText={set('title')}
        error={errors.title}
      />
      <EventDateFields
        type={values.type}
        timezone={values.timezone}
        values={values}
        errors={errors}
        onChange={(field, value) => set(field)(value)}
        fieldRefs={dateFields}
      />
      {/* O retiro, a novena e o casamento não se repetem (BR42). */}
      {isNew && isRecurringEventType(values.type) && (
        <RepeatFields
          date={values.date}
          timezone={values.timezone}
          values={values.repeat}
          errors={errors.repeat}
          onChange={set('repeat')}
        />
      )}
      {/* Cada data da repetição é um evento próprio, sem outras datas. */}
      {isNew && !repeats(values) && (
        <OtherDatesFields values={values} errors={errors.otherDates} onChange={setValues} />
      )}
      <SelectField
        label={t.events.timezone}
        value={values.timezone}
        options={eventTimezoneOptions(initial.timezone, t)}
        onChange={set('timezone')}
      />
      <LocationField
        ref={locationField}
        ministryId={target.kind === 'new' ? target.ministryId : target.event.ministryId}
        value={values.location}
        onChange={set('location')}
        error={errors.location}
      />
      {liturgical && (
        <>
          <Heading>{t.liturgy.day}</Heading>
          <LiturgicalDays days={chosenDays(values)} items={items} />
        </>
      )}
      {asksRosterAgain && (
        <Muted accessibilityLiveRegion="polite">{t.events.dates.asksRosterAgain}</Muted>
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

/** Na edição, o que muda em todas as datas do evento e o que é só da aberta (BR39). */
function OtherDatesNotice({ event }: { event: MinistryEvent }) {
  const t = useMessages();
  const { repeats } = useEventDates(event);
  return repeats ? <Muted>{t.events.dates.titleForAll}</Muted> : null;
}

interface LiturgicalDaysProps {
  readonly days: readonly string[];
  readonly items: readonly SetlistItem[];
}

/** O dia litúrgico de cada data preenchida; com mais de uma, cada um vem sob a sua data. */
function LiturgicalDays({ days, items }: LiturgicalDaysProps) {
  const t = useMessages();
  if (days.length === 0) return <Muted>{t.liturgy.enterDate}</Muted>;
  return days.map((date) => (
    <DayPreview key={date} date={date} named={days.length > 1} items={items} />
  ));
}

interface DayPreviewProps extends Pick<LiturgicalDaysProps, 'items'> {
  readonly date: string;
  readonly named: boolean;
}

function DayPreview({ date, named, items }: DayPreviewProps) {
  const t = useMessages();
  const day = useLiturgicalDay(date);
  return (
    <>
      {named && <Strong accessibilityRole="header">{formatDayAndMonth(date, t)}</Strong>}
      {day.isPending ? (
        <LoadingState label={t.liturgy.consulting} />
      ) : day.isError ? (
        <ErrorState error={day.error} />
      ) : (
        <LiturgicalDaySummary day={day.data ?? null} />
      )}
      {hasLeftoverGloria(items, day.data ?? null) && (
        <Strong accessibilityLiveRegion="polite">{t.events.conversion.gloriaStays}</Strong>
      )}
    </>
  );
}
