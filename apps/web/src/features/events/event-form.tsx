'use client';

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
import { isApiError } from '@missa/api-client';
import {
  EVENT_TYPES,
  followsLiturgicalCalendar,
  hasLeftoverGloria,
  hasNamedMoments,
  isRecurringEventType,
  type MinistryEvent,
  type SetlistItem,
} from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
import { useFocusFirstInvalid } from '../../components/ui/use-focus-first-invalid';
import { LiturgicalDaySummary } from '../liturgy/liturgical-day';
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
  /** Ações secundárias ao lado do envio. */
  readonly secondaryAction?: ReactNode;
}

export function EventForm({
  target,
  initial,
  items = [],
  submitLabel,
  pendingLabel,
  onSaved,
  onReload,
  secondaryAction,
}: EventFormProps) {
  const t = useMessages();
  const [values, setValues] = useState(initial);
  const { errors, failure, pending, submit } = useEventSubmission(target);
  const asksRosterAgain = useExpiringAnswers(target.kind === 'new' ? null : target.event, values);
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();
  const features = useFeatures();
  const liturgical = features.liturgy && followsLiturgicalCalendar(values.type);
  const nextStep = target.kind === 'new' ? nextStepOf(values.type, t) : null;
  const conflict = isApiError(failure) && failure.kind === 'conflict';
  const ministryId = target.kind === 'new' ? target.ministryId : target.event.ministryId;

  const isNew = target.kind === 'new';
  const repeating = isNew && repeats(values);
  const change = (field: keyof Omit<EventFormValues, 'otherDates' | 'repeat'>, value: string) =>
    setValues((current) => ({ ...current, [field]: value }));
  const set =
    (field: 'type' | 'title' | 'timezone') => (event: { currentTarget: { value: string } }) =>
      change(field, event.currentTarget.value);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await submit(values);
    if (saved) onSaved(saved);
    else focusFirstInvalid();
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <form ref={formRef} className="grid gap-4" onSubmit={onSubmit} noValidate>
        {target.kind === 'new' ? (
          <SelectField label={t.events.type} value={values.type} onChange={set('type')}>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.eventTypes[type]}
              </option>
            ))}
          </SelectField>
        ) : (
          <p>
            <span className="font-semibold">{t.events.typeIs(t.eventTypes[values.type])}</span>{' '}
            {target.kind === 'existing' && (
              <span className="text-muted-foreground">{t.events.typeFixed}</span>
            )}
          </p>
        )}
        {target.kind === 'existing' && <OtherDatesNotice event={target.event} />}
        {target.kind === 'existing' && target.event.recurrenceId && (
          <p className="notice">{t.events.recurrence.editOnlyThis}</p>
        )}
        <TextField
          label={t.events.title}
          value={values.title}
          onChange={set('title')}
          error={errors.title}
          placeholder={t.events.titleExample}
        />
        <EventDateFields type={values.type} values={values} errors={errors} onChange={change} />
        {/* O retiro, a novena e o casamento não se repetem (BR42). */}
        {isNew && isRecurringEventType(values.type) && (
          <RepeatFields
            date={values.date}
            values={values.repeat}
            errors={errors.repeat}
            onChange={(repeat) => setValues((current) => ({ ...current, repeat }))}
          />
        )}
        {/* Cada data da repetição é um evento próprio, sem outras datas. */}
        {isNew && !repeating && (
          <OtherDatesFields values={values} errors={errors.otherDates} onChange={setValues} />
        )}
        <SelectField label={t.events.timezone} value={values.timezone} onChange={set('timezone')}>
          {eventTimezoneOptions(initial.timezone, t).map((zone) => (
            <option key={zone.value} value={zone.value}>
              {zone.label}
            </option>
          ))}
        </SelectField>
        <LocationField
          ministryId={ministryId}
          value={values.location}
          onChange={(location) => change('location', location)}
          error={errors.location}
        />
        {asksRosterAgain && (
          <p role="status" className="notice">
            {t.events.dates.asksRosterAgain}
          </p>
        )}
        {failure !== null && <ErrorState error={failure} />}
        {conflict && onReload && (
          <div className="grid justify-items-start gap-1">
            <Button type="button" variant="outline" onClick={onReload}>
              {t.events.reload}
            </Button>
            <p className="text-sm text-muted-foreground">{t.events.reloadWarning}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? pendingLabel : submitLabel}
          </Button>
          {secondaryAction}
        </div>
      </form>
      {(liturgical || nextStep) && (
        <aside
          className="grid content-start gap-3"
          aria-labelledby={liturgical ? 'day-title' : undefined}
        >
          {/* Só a missa segue o dia litúrgico (BR32). */}
          {liturgical && (
            <>
              <h2 id="day-title">{t.liturgy.day}</h2>
              <LiturgicalDays days={chosenDays(values)} items={items} />
            </>
          )}
          {nextStep && <p className="text-sm text-muted-foreground">{nextStep}</p>}
        </aside>
      )}
    </div>
  );
}

/** Na edição, o que muda em todas as datas do evento e o que é só da aberta (BR39). */
function OtherDatesNotice({ event }: { event: MinistryEvent }) {
  const t = useMessages();
  const { repeats } = useEventDates(event);
  return repeats ? <p className="notice">{t.events.dates.titleForAll}</p> : null;
}

interface LiturgicalDaysProps {
  readonly days: readonly string[];
  readonly items: readonly SetlistItem[];
}

/** O dia litúrgico de cada data preenchida; com mais de uma, cada um vem sob a sua data. */
function LiturgicalDays({ days, items }: LiturgicalDaysProps) {
  const t = useMessages();
  if (days.length === 0) return <p className="text-muted-foreground">{t.liturgy.chooseDate}</p>;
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
    <div className="grid gap-1">
      {named && <h3 className="text-sm font-semibold">{formatDayAndMonth(date, t)}</h3>}
      {day.isPending ? (
        <LoadingState label={t.liturgy.consulting} />
      ) : day.isError ? (
        <ErrorState error={day.error} />
      ) : (
        <LiturgicalDaySummary day={day.data ?? null} />
      )}
      {hasLeftoverGloria(items, day.data ?? null) && (
        <p role="status" className="notice notice-warning">
          {t.events.conversion.gloriaStays}
        </p>
      )}
    </div>
  );
}

/** O que o evento novo ganha no passo seguinte, quando não começa com a lista livre. */
function nextStepOf(type: EventFormValues['type'], t: Messages): string | null {
  if (type === 'mass') return t.liturgy.massTemplate;
  if (hasNamedMoments(type)) return t.liturgy.namedMomentsNextStep[type];
  return null;
}
