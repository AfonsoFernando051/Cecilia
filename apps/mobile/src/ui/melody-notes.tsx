import { useMessages, useNoteName } from '@missa/app-core';
import { SPAN_NOTES } from '@missa/domain';
import { SelectField } from './select-field';
import { Body } from './text';

const UNKNOWN = 'unknown';

export interface MelodyNotesProps {
  readonly lowest: number | null;
  readonly highest: number | null;
  readonly onChange: (lowest: number | null, highest: number | null) => void;
  readonly error?: string | undefined;
}

/** A nota mais grave e a mais aguda da melodia; "Não sei" deixa em branco (BR54). */
export function MelodyNotes({ lowest, highest, onChange, error }: MelodyNotesProps) {
  const t = useMessages().melody;
  const nameOf = useNoteName();
  const options = [
    { value: UNKNOWN, label: t.unknown },
    ...SPAN_NOTES.map((midi) => ({ value: String(midi), label: nameOf(midi) })),
  ];
  const valueOf = (midi: number | null) => (midi === null ? UNKNOWN : String(midi));
  const midiOf = (value: string) => (value === UNKNOWN ? null : Number(value));
  return (
    <>
      <SelectField
        label={t.lowest}
        value={valueOf(lowest)}
        options={options}
        onChange={(value) => onChange(midiOf(value), highest)}
      />
      <SelectField
        label={t.highest}
        value={valueOf(highest)}
        options={options}
        onChange={(value) => onChange(lowest, midiOf(value))}
      />
      {error ? <Body accessibilityRole="alert">{error}</Body> : null}
    </>
  );
}
