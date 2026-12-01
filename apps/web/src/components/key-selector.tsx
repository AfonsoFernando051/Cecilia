'use client';

import { formatKey, listKeys, parseKey, transposeKey } from '@missa/chords';
import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';
import { Button } from './ui/button';

interface KeySelectorProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (key: string) => void;
  readonly withStepButtons?: boolean;
  readonly disabled?: boolean;
}

/** Escolha de tonalidade no mesmo modo (maior/menor) da tonalidade atual. */
export function KeySelector({
  label,
  value,
  onChange,
  withStepButtons,
  disabled,
}: KeySelectorProps) {
  const id = useId();
  const current = parseKey(value);
  const options = listKeys(current?.mode ?? 'major').map(formatKey);
  const step = (semitones: number) =>
    current && onChange(formatKey(transposeKey(current, semitones)));

  return (
    <div className="flex items-end gap-2">
      {withStepButtons && (
        <Button
          variant="secondary"
          className="icon-button"
          aria-label="Descer meio tom"
          disabled={disabled || !current}
          onClick={() => step(-1)}
        >
          <Minus aria-hidden size={18} />
        </Button>
      )}
      <div className="grid gap-1.5">
        <label htmlFor={id}>{label}</label>
        <select
          id={id}
          value={current ? formatKey(current) : ''}
          disabled={disabled}
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          {!current && <option value="">—</option>}
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
      {withStepButtons && (
        <Button
          variant="secondary"
          className="icon-button"
          aria-label="Subir meio tom"
          disabled={disabled || !current}
          onClick={() => step(1)}
        >
          <Plus aria-hidden size={18} />
        </Button>
      )}
    </div>
  );
}
