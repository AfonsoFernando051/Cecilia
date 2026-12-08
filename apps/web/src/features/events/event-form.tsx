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
import { EVENT_TYPES, type MinistryEvent } from '@missa/domain';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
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
  const hasDate = isIsoDate(values.date);
  const isRetreat = values.type === 'retreat';
  const features = useFeatures();
  const day = useLiturgicalDay(features.liturgy && hasDate ? values.date : null);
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
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        {target.kind === 'new' ? (
          <SelectField label="Tipo de evento" value={values.type} onChange={set('type')}>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.eventTypes[type]}
              </option>
            ))}
          </SelectField>
        ) : (
          <p>
            <span className="font-semibold">Tipo: {t.eventTypes[values.type]}.</span>{' '}
            <span className="text-muted-foreground">O tipo não muda depois de criado.</span>
          </p>
        )}
        <TextField
          label="Título"
          value={values.title}
          onChange={set('title')}
          error={errors.title}
          placeholder="Ex.: Missa das 10h"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={isRetreat ? 'Data de início' : 'Data'}
            type="date"
            value={values.date}
            onChange={set('date')}
            error={errors.date}
          />
          <TextField
            label={isRetreat ? 'Horário de início' : 'Horário'}
            type="time"
            value={values.time}
            onChange={set('time')}
            error={errors.time}
          />
          {isRetreat && (
            <TextField
              label="Data de término"
              type="date"
              min={values.date}
              value={values.endDate}
              onChange={set('endDate')}
              error={errors.endDate}
            />
          )}
          {isRetreat && (
            <TextField
              label="Horário de término"
              type="time"
              value={values.endTime}
              onChange={set('endTime')}
              error={errors.endTime}
            />
          )}
        </div>
        <SelectField label="Fuso horário" value={values.timezone} onChange={set('timezone')}>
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
              Recarregar dados
            </Button>
            <p className="text-sm text-muted-foreground">
              O que você digitou será substituído pela versão atual.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? pendingLabel : submitLabel}
          </Button>
          {secondaryAction}
        </div>
      </form>
      {features.liturgy && (
        <aside className="grid content-start gap-3" aria-labelledby="day-title">
          <h2 id="day-title">Dia litúrgico</h2>
          {!hasDate ? (
            <p className="text-muted-foreground">Escolha a data para ver o dia no calendário.</p>
          ) : day.isPending ? (
            <LoadingState label="Consultando o calendário" />
          ) : day.isError ? (
            <ErrorState error={day.error} />
          ) : (
            <LiturgicalDaySummary day={day.data ?? null} />
          )}
          {target.kind === 'new' && values.type === 'mass' && (
            <p className="text-sm text-muted-foreground">
              A missa começa com o modelo de momentos editável no próximo passo.
            </p>
          )}
          {target.kind === 'new' && isRetreat && (
            <p className="text-sm text-muted-foreground">
              No próximo passo você cria os momentos do retiro, cada um com quantas músicas quiser.
            </p>
          )}
        </aside>
      )}
    </div>
  );
}
