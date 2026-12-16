'use client';

import {
  customRepeat,
  monthlyByOn,
  monthlyChoices,
  repeatOptions,
  useMessages,
  type RepeatErrors,
  type RepeatFrequency,
  type RepeatValues,
} from '@missa/app-core';
import type { Weekday } from '@missa/domain';
import { useId } from 'react';
import { SelectField, TextField } from '../../components/ui/field';

interface RepeatFieldsProps {
  /** A data escolhida (AAAA-MM-DD): as opções saem dela. */
  readonly date: string;
  readonly values: RepeatValues;
  readonly errors: RepeatErrors | undefined;
  readonly onChange: (values: RepeatValues) => void;
  /** Na mudança da repetição, "Não se repete" é o "Encerrar a repetição". */
  readonly withoutNone?: boolean;
}

const FREQUENCIES: readonly RepeatFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];
const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** O "Repetir" do Google Agenda: as opções usuais da data e o "Personalizar…" (BR42). */
export function RepeatFields({ date, values, errors, onChange, withoutNone }: RepeatFieldsProps) {
  const t = useMessages();
  const words = t.events.recurrence;
  const options = repeatOptions(date, t).filter(({ value }) => !withoutNone || value !== 'none');
  const choose = (choice: string) => {
    const option = options.find(({ value }) => value === choice);
    if (!option) return;
    // O "Personalizar…" começa toda semana, no dia da data, como no Google Agenda.
    onChange(
      option.value === 'custom' && values.choice !== 'custom'
        ? customRepeat(date)
        : { ...values, choice: option.value },
    );
  };
  return (
    <div className="grid gap-4">
      <SelectField
        label={words.repeat}
        value={values.choice}
        onChange={(event) => choose(event.currentTarget.value)}
        hint={options.length > 1 ? undefined : words.chooseDate}
      >
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      {values.choice === 'custom' && options.length > 1 && (
        <CustomRepeat date={date} values={values} errors={errors ?? {}} onChange={onChange} />
      )}
      {values.choice !== 'none' && <p className="field-hint">{words.ownSetlists}</p>}
    </div>
  );
}

function CustomRepeat({
  date,
  values,
  errors,
  onChange,
}: {
  date: string;
  values: RepeatValues;
  errors: RepeatErrors;
  onChange: (values: RepeatValues) => void;
}) {
  const t = useMessages();
  const words = t.events.recurrence;
  const name = useId();
  const interval = Number(values.interval) || 1;
  const set = (change: Partial<RepeatValues>) => onChange({ ...values, ...change });
  const toggle = (day: Weekday) =>
    set({
      weekdays: values.weekdays.includes(day)
        ? values.weekdays.filter((chosen) => chosen !== day)
        : [...values.weekdays, day],
    });
  const ends = [
    { value: 'never', label: words.never },
    { value: 'until', label: words.onDate },
    { value: 'count', label: words.afterCount },
  ] as const;

  return (
    <fieldset className="panel grid min-w-0 gap-4 p-4 pt-3">
      <legend className="float-left font-semibold">{words.custom}</legend>
      <div className="clear-both grid gap-4 sm:grid-cols-2">
        <TextField
          label={words.every}
          inputMode="numeric"
          value={values.interval}
          error={errors.interval}
          onChange={(event) => set({ interval: event.currentTarget.value })}
        />
        <SelectField
          label={words.frequency}
          value={values.frequency}
          onChange={(event) => {
            const frequency = FREQUENCIES.find((f) => f === event.currentTarget.value);
            if (frequency) set({ frequency });
          }}
        >
          {FREQUENCIES.map((frequency) => (
            <option key={frequency} value={frequency}>
              {words.units[frequency](interval)}
            </option>
          ))}
        </SelectField>
      </div>
      {values.frequency === 'weekly' && (
        <fieldset
          className="grid gap-1.5"
          aria-describedby={errors.weekdays ? `${name}-days` : undefined}
        >
          <legend className="mb-1.5 font-semibold">{words.onWeekdays}</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => (
              <label
                key={day}
                className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-border px-3 text-sm font-semibold has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring lg:min-h-9"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  aria-label={words.weekdayNames[day]}
                  checked={values.weekdays.includes(day)}
                  onChange={() => toggle(day)}
                />
                <span aria-hidden>{words.weekdayShort[day]}</span>
              </label>
            ))}
          </div>
          {errors.weekdays && (
            <span id={`${name}-days`} className="field-error">
              {errors.weekdays}
            </span>
          )}
        </fieldset>
      )}
      {values.frequency === 'monthly' && (
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 font-semibold">{words.monthlyBy}</legend>
          {monthlyChoices(date, t).map((option) => (
            <label
              key={option.value}
              className="flex min-h-11 items-center gap-3 font-normal lg:min-h-9"
            >
              <input
                type="radio"
                name={`${name}-monthly`}
                checked={monthlyByOn(values.monthlyBy, date) === option.value}
                onChange={() => set({ monthlyBy: option.value })}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 font-semibold">{words.ends}</legend>
        {ends.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 items-center gap-3 font-normal lg:min-h-9"
          >
            <input
              type="radio"
              name={`${name}-end`}
              checked={values.endKind === option.value}
              onChange={() => set({ endKind: option.value })}
            />
            {option.label}
          </label>
        ))}
        {values.endKind === 'until' && (
          <TextField
            label={words.untilDate}
            type="date"
            min={date}
            value={values.until}
            error={errors.until}
            onChange={(event) => set({ until: event.currentTarget.value })}
          />
        )}
        {values.endKind === 'count' && (
          <TextField
            label={words.count}
            inputMode="numeric"
            value={values.count}
            error={errors.count}
            onChange={(event) => set({ count: event.currentTarget.value })}
          />
        )}
      </fieldset>
    </fieldset>
  );
}
