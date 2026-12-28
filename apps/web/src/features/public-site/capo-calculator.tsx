'use client';

import {
  formatKey,
  listKeys,
  openShapeCapos,
  parseKey,
  semitonesBetween,
  shapeKey,
} from '@missa/chords';
import { MAX_CAPO } from '@missa/domain';
import { interfaceMessages as t } from '@missa/i18n';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';

const keys = [...listKeys('major'), ...listKeys('minor')];
const frets = Array.from({ length: MAX_CAPO + 1 }, (_, index) => index);
const position = (n: number) => (n === 0 ? t.capo.none : t.capo.fret(n));
const option = (name: string) => (
  <option key={name} value={name}>
    {name}
  </option>
);

export function CapoCalculator() {
  const [sound, setSound] = useState('D');
  const [fret, setFret] = useState(2);
  const shape = shapeKey(sound, fret);
  const target = keys.find((key) => formatKey(key) === sound);
  if (!target) throw new Error('Unknown sound key');
  const shapes = listKeys(target.mode).map(formatKey);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label={t.capo.sound}
          value={sound}
          onChange={(event) => setSound(event.target.value)}
        >
          {keys.map(formatKey).map(option)}
        </SelectField>
        <SelectField
          label={t.capo.neck}
          value={fret}
          onChange={(event) => setFret(Number(event.target.value))}
        >
          {frets.map((n) => (
            <option key={n} value={n}>
              {position(n)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t.capoCalculator.shapes}
          value={shape}
          onChange={(event) => {
            const key = parseKey(event.target.value);
            if (key) setFret(semitonesBetween(key, target));
          }}
        >
          {shapes.map(option)}
        </SelectField>
      </div>
      <div role="status" aria-atomic="true" className="brand-panel grid gap-2 rounded-2xl p-6">
        <strong className="text-lg text-[var(--brand-gold-soft)]">{position(fret)}</strong>
        <p className="text-3xl font-bold">{t.capo.playsShapes(shape)}</p>
        <p>
          {t.capo.soundsIn(sound)} {fret === 12 && t.capoCalculator.octave}
        </p>
      </div>
      <section className="grid gap-3">
        <h2 className="text-xl">{t.capoCalculator.suggestions}</h2>
        <div className="flex flex-wrap gap-3">
          {openShapeCapos(sound, 7).map((n) => (
            <Button
              key={n}
              variant={n === fret ? 'default' : 'outline'}
              aria-pressed={n === fret}
              onClick={() => setFret(n)}
            >
              {position(n)} · {shapeKey(sound, n)}
            </Button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t.capoCalculator.hint}</p>
      </section>
    </div>
  );
}
