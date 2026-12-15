'use client';

import {
  eventTimezoneOptions,
  isIsoDate,
  useEventSubmission,
  useFeatures,
  useLiturgicalDay,
  type EventFormValues,
  type EventTarget,
  useMessages,
} from '@missa/app-core';
import { isApiError } from '@missa/api-client';
import { EVENT_TYPES, followsLiturgicalCalendar, type MinistryEvent } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
import { useFocusFirstInvalid } from '../../components/ui/use-focus-first-invalid';
import { LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { LocationField } from './location-field';

interface EventFormProps {
  readonly target: EventTarget;
  readonly initial: EventFormValues;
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
  submitLabel,
  pendingLabel,
  onSaved,
  onReload,
  secondaryAction,
}: EventFormProps) {
  const t = useMessages();
  const [values, setValues] = useState(initial);
  const { errors, failure, pending, submit } = useEventSubmission(target);
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();
  const hasDate = isIsoDate(values.date);
  const isRetreat = values.type === 'retreat';
  const features = useFeatures();
  const liturgical = features.liturgy && followsLiturgicalCalendar(values.type);
  const day = useLiturgicalDay(liturgical && hasDate ? values.date : null);
  const nextStep = target.kind === 'new' ? nextStepOf(values.type, t) : null;
  const conflict = isApiError(failure) && failure.kind === 'conflict';
  const ministryId = target.kind === 'new' ? target.ministryId : target.event.ministryId;

  const set = (field: keyof EventFormValues) => (event: { currentTarget: { value: string } }) => {
    const { value } = event.currentTarget;
    setValues((current) => ({ ...current, [field]: value }));
  };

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
            <span className="text-muted-foreground">{t.events.typeFixed}</span>
          </p>
        )}
        <TextField
          label={t.events.title}
          value={values.title}
          onChange={set('title')}
          error={errors.title}
          placeholder={t.events.titleExample}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={isRetreat ? t.events.startDate : t.events.date}
            type="date"
            value={values.date}
            onChange={set('date')}
            error={errors.date}
          />
          <TextField
            label={isRetreat ? t.events.startTime : t.events.time}
            type="time"
            value={values.time}
            onChange={set('time')}
            error={errors.time}
          />
          {isRetreat && (
            <TextField
              label={t.events.endDate}
              type="date"
              min={values.date}
              value={values.endDate}
              onChange={set('endDate')}
              error={errors.endDate}
            />
          )}
          {isRetreat && (
            <TextField
              label={t.events.endTime}
              type="time"
              value={values.endTime}
              onChange={set('endTime')}
              error={errors.endTime}
            />
          )}
        </div>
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
          onChange={(location) => setValues((current) => ({ ...current, location }))}
          error={errors.location}
        />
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
              {!hasDate ? (
                <p className="text-muted-foreground">{t.liturgy.chooseDate}</p>
              ) : day.isPending ? (
                <LoadingState label={t.liturgy.consulting} />
              ) : day.isError ? (
                <ErrorState error={day.error} />
              ) : (
                <LiturgicalDaySummary day={day.data ?? null} />
              )}
            </>
          )}
          {nextStep && <p className="text-sm text-muted-foreground">{nextStep}</p>}
        </aside>
      )}
    </div>
  );
}

/** O que o evento novo ganha no passo seguinte, quando não começa com a lista livre. */
function nextStepOf(type: EventFormValues['type'], t: Messages): string | null {
  if (type === 'mass') return t.liturgy.massTemplate;
  if (type === 'retreat') return t.liturgy.retreatNextStep;
  return null;
}
