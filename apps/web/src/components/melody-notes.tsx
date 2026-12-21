'use client';

import { useMessages, useNoteName } from '@missa/app-core';
import { SPAN_NOTES } from '@missa/domain';
import { SelectField } from './ui/field';

interface MelodyNotesProps {
  readonly lowest: number | null;
  readonly highest: number | null;
  readonly onChange: (lowest: number | null, highest: number | null) => void;
  readonly error?: string | undefined;
}

/** A nota mais grave e a mais aguda da melodia; "Não sei" deixa em branco (BR54). */
export function MelodyNotes({ lowest, highest, onChange, error }: MelodyNotesProps) {
  const t = useMessages().melody;
  const nameOf = useNoteName();
  const field = (label: string, value: number | null, change: (midi: number | null) => void) => (
    <SelectField
      label={label}
      value={value ?? ''}
      onChange={(event) =>
        change(event.currentTarget.value === '' ? null : Number(event.currentTarget.value))
      }
    >
      <option value="">{t.unknown}</option>
      {SPAN_NOTES.map((midi) => (
        <option key={midi} value={midi}>
          {nameOf(midi)}
        </option>
      ))}
    </SelectField>
  );
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {field(t.lowest, lowest, (midi) => onChange(midi, highest))}
        {field(t.highest, highest, (midi) => onChange(lowest, midi))}
      </div>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
