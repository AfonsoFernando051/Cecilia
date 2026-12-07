import { isApiError } from '@missa/api-client';
import {
  eventTimezoneOptions,
  formatBrDate,
  maskBrDate,
  maskTime,
  parseBrDate,
  useEventSubmission,
  useFeatures,
  useLiturgicalDay,
  type EventFormValues,
  type EventTarget,
} from '@missa/app-core';
import { EVENT_TYPES, eventTypeLabels, type MinistryEvent } from '@missa/domain';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { SelectField } from '../../ui/select-field';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { LiturgicalDaySummary } from '../calendar/liturgical-day';
import { LocationField } from './location-field';

const TYPES = EVENT_TYPES.map((value) => ({ value, label: eventTypeLabels[value] }));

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
  const { target, initial, onSaved, onReload } = props;
  const [values, setValues] = useState(initial);
  // A pessoa digita DD/MM/AAAA; o formulário compartilhado trabalha com AAAA-MM-DD.
  const [dateText, setDateText] = useState(() => formatBrDate(initial.date));
  const [endDateText, setEndDateText] = useState(() => formatBrDate(initial.endDate));
  const isRetreat = values.type === 'retreat';
  const { errors, failure, pending, submit } = useEventSubmission(target);
  const date = parseBrDate(dateText);
  const features = useFeatures();
  const day = useLiturgicalDay(features.liturgy ? date : null);
  const conflict = isApiError(failure) && failure.kind === 'conflict';

  const set =
    <Field extends keyof EventFormValues>(field: Field) =>
    (value: EventFormValues[Field]) =>
      setValues((current) => ({ ...current, [field]: value }));

  const save = async () => {
    const saved = await submit({
      ...values,
      date: date ?? '',
      endDate: parseBrDate(endDateText) ?? '',
    });
    if (saved) onSaved(saved);
  };

  return (
    <>
      {target.kind === 'new' ? (
        <SelectField
          label="Tipo de evento"
          value={values.type}
          options={TYPES}
          onChange={set('type')}
        />
      ) : (
        <>
          <Strong>Tipo: {eventTypeLabels[values.type]}.</Strong>
          <Muted>O tipo não muda depois de criado.</Muted>
        </>
      )}
      <TextField
        label="Título"
        value={values.title}
        onChangeText={set('title')}
        error={errors.title}
      />
      <TextField
        label={isRetreat ? 'Data de início (DD/MM/AAAA)' : 'Data (DD/MM/AAAA)'}
        value={dateText}
        onChangeText={(text) => setDateText(maskBrDate(text))}
        keyboardType="number-pad"
        error={errors.date}
      />
      {isRetreat && (
        <TextField
          label="Data de término (DD/MM/AAAA)"
          value={endDateText}
          onChangeText={(text) => setEndDateText(maskBrDate(text))}
          keyboardType="number-pad"
          error={errors.endDate}
        />
      )}
      <TextField
        label="Horário (HH:MM)"
        value={values.time}
        onChangeText={(text) => set('time')(maskTime(text))}
        keyboardType="number-pad"
        error={errors.time}
      />
      <SelectField
        label="Fuso horário"
        value={values.timezone}
        options={eventTimezoneOptions(initial.timezone)}
        onChange={set('timezone')}
      />
      <LocationField
        ministryId={target.kind === 'new' ? target.ministryId : target.event.ministryId}
        value={values.location}
        onChange={set('location')}
        error={errors.location}
      />
      {features.liturgy && (
        <>
          <Heading>Dia litúrgico</Heading>
          {date === null ? (
            <Muted>Informe a data para ver o dia no calendário.</Muted>
          ) : day.isPending ? (
            <LoadingState label="Consultando o calendário" />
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
          <Button label="Recarregar dados" variant="outline" onPress={onReload} />
          <Muted>O que você digitou será substituído pela versão atual.</Muted>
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
