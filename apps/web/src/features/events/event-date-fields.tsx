'use client';

import {
  changeEventDate,
  useMessages,
  withAnotherDate,
  withoutDate,
  type EventDateErrors,
  type EventDateValues,
  type EventDraftErrors,
  type EventFormValues,
} from '@missa/app-core';
import type { EventType } from '@missa/domain';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

interface EventDateFieldsProps {
  readonly type: EventType;
  readonly values: EventDateValues;
  readonly errors: EventDateErrors;
  readonly onChange: (field: keyof EventDateValues, value: string) => void;
}

/** Quando é uma data do evento. O retiro tem também o último dia e o horário de término. */
export function EventDateFields({ type, values, errors, onChange }: EventDateFieldsProps) {
  const t = useMessages();
  const isRetreat = type === 'retreat';
  const field = (name: keyof EventDateValues) => ({
    value: values[name],
    error: errors[name],
    onChange: (event: { currentTarget: { value: string } }) =>
      onChange(name, event.currentTarget.value),
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        label={isRetreat ? t.events.startDate : t.events.date}
        type="date"
        {...field('date')}
      />
      <TextField
        label={isRetreat ? t.events.startTime : t.events.time}
        type="time"
        {...field('time')}
      />
      {isRetreat && (
        <TextField label={t.events.endDate} type="date" min={values.date} {...field('endDate')} />
      )}
      {isRetreat && <TextField label={t.events.endTime} type="time" {...field('endTime')} />}
    </div>
  );
}

interface AddedDateProps {
  readonly name: string;
  readonly removeLabel: string;
  readonly onRemove: () => void;
  readonly children: ReactNode;
}

/** Aparece quando a pessoa pede outra data, e por isso já recebe o foco. */
function AddedDate({ name, removeLabel, onRemove, children }: AddedDateProps) {
  const group = useRef<HTMLFieldSetElement>(null);
  useEffect(() => group.current?.querySelector('input')?.focus(), []);
  return (
    <fieldset ref={group} className="panel relative min-w-0 p-4 pt-3">
      <legend className="float-left flex min-h-11 items-center font-semibold lg:min-h-9">
        {name}
      </legend>
      <Button
        variant="ghost"
        size="icon-sm"
        className="float-right"
        aria-label={removeLabel}
        onClick={onRemove}
      >
        <Trash2 aria-hidden />
      </Button>
      <div className="clear-both pt-1">{children}</div>
    </fieldset>
  );
}

interface OtherDatesFieldsProps {
  readonly values: EventFormValues;
  readonly errors: EventDraftErrors['otherDates'];
  readonly onChange: (change: (current: EventFormValues) => EventFormValues) => void;
}

/** As datas do evento novo além da primeira, todas com o mesmo repertório (BR39). */
export function OtherDatesFields({ values, errors, onChange }: OtherDatesFieldsProps) {
  const t = useMessages();
  const addButton = useRef<HTMLButtonElement>(null);
  return (
    <>
      {values.otherDates.map((date, index) => {
        const position = index + 2;
        return (
          <AddedDate
            key={position}
            name={t.events.dates.ordinal(position)}
            removeLabel={t.events.dates.remove(position)}
            onRemove={() => {
              onChange((current) => withoutDate(current, index));
              addButton.current?.focus();
            }}
          >
            <EventDateFields
              type={values.type}
              values={date}
              errors={errors?.get(date) ?? {}}
              onChange={(field, value) =>
                onChange((current) => changeEventDate(current, index, field, value))
              }
            />
          </AddedDate>
        );
      })}
      <div className="grid justify-items-start gap-1.5">
        <Button ref={addButton} variant="outline" onClick={() => onChange(withAnotherDate)}>
          <CalendarPlus aria-hidden />
          {t.events.dates.add}
        </Button>
        <p className="field-hint">{t.events.dates.addHint}</p>
      </div>
    </>
  );
}
