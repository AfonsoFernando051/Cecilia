'use client';

import { useMessages } from '@missa/app-core';
import { noteName, noteOfMidi, TUNINGS, type TuningId } from '@missa/chords';
import { Pin } from 'lucide-react';
import { useId } from 'react';

interface TunerStringsProps {
  readonly tuning: TuningId;
  /** A corda que o afinador está medindo agora, pela posição na afinação. */
  readonly target: number | null;
  /** A corda fixada pela pessoa; `null` reconhece sozinho. */
  readonly locked: number | null;
  readonly onToggle: (string: number) => void;
}

/** As cordas soltas do instrumento: tocar numa fixa a medição nela; tocar de novo solta. */
export function TunerStrings({ tuning, target, locked, onToggle }: TunerStringsProps) {
  const t = useMessages();
  const titleId = useId();
  const hintId = useId();
  return (
    <div
      role="group"
      aria-labelledby={titleId}
      aria-describedby={hintId}
      className="grid justify-items-center gap-3 border-t border-border pt-5"
    >
      <p id={titleId} className="rubric">
        {t.tuner.strings}
      </p>
      <div className="tuner-strings">
        {TUNINGS[tuning].strings.map((midi, string) => {
          const { pitchClass, octave } = noteOfMidi(midi);
          const name = noteName(midi);
          return (
            <button
              key={string}
              type="button"
              className="tuner-string"
              aria-label={t.tuner.stringName(name, t.tuner.spokenNote(pitchClass, octave))}
              aria-pressed={locked === string}
              aria-current={target === string ? 'true' : undefined}
              onClick={() => onToggle(string)}
            >
              {locked === string && <Pin aria-hidden size={14} strokeWidth={2} />}
              {name}
            </button>
          );
        })}
      </div>
      <p id={hintId} className="field-hint text-center">
        {t.tuner.stringsHint}
      </p>
    </div>
  );
}
