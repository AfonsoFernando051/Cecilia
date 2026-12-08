'use client';

import { useMessages } from '@missa/app-core';
import { formatKey, listKeys, parseKey, transposeKey } from '@missa/chords';
import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';
import { cn } from '../lib/utils';

interface KeyStepperProps {
  /** Rótulo acessível, ex.: "Tom de Luz da Manhã". */
  readonly label: string;
  /** Tom em uso (evento ou pessoal). */
  readonly value: string;
  /** Tom original da música; a diferença é destacada. */
  readonly originalKey: string;
  readonly onChange: (key: string) => void;
  /** `touch`: 44 px (mobile e modo músico); `compact`: 32 px em listas no desktop. */
  readonly size?: 'touch' | 'compact';
  readonly disabled?: boolean;
}

/** Controle − tom + do design. O valor central também permite escolher o tom direto. */
export function KeyStepper(props: KeyStepperProps) {
  const t = useMessages();
  const { label, value, originalKey, onChange, size = 'touch', disabled } = props;
  const id = useId();
  const current = parseKey(value);
  const original = parseKey(originalKey);
  const changed =
    current !== null &&
    original !== null &&
    (current.tonic !== original.tonic || current.mode !== original.mode);
  const options = listKeys(current?.mode ?? 'major').map(formatKey);
  const step = (semitones: number) =>
    current && onChange(formatKey(transposeKey(current, semitones)));
  const touch = size === 'touch';
  const stepClass = cn(
    'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-foreground hover:bg-accent disabled:pointer-events-none disabled:text-muted-foreground',
    !touch && 'lg:size-8 lg:rounded-md',
  );

  return (
    <div
      data-changed={changed}
      className={cn('inline-flex items-center rounded-xl bg-muted', !touch && 'lg:rounded-lg')}
    >
      <button
        type="button"
        className={stepClass}
        aria-label={t.keys.lower}
        disabled={disabled || !current}
        onClick={() => step(-1)}
      >
        <Minus aria-hidden="true" size={18} strokeWidth={1.75} />
      </button>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        className={cn(
          'key-value font-mono font-bold',
          changed && 'bg-key-changed text-key-changed-foreground',
        )}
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
      {changed && <span className="sr-only">{t.keys.original(originalKey)}</span>}
      <button
        type="button"
        className={stepClass}
        aria-label={t.keys.raise}
        disabled={disabled || !current}
        onClick={() => step(1)}
      >
        <Plus aria-hidden="true" size={18} strokeWidth={1.75} />
      </button>
    </div>
  );
}
