import { capoFrets, useMessages } from '@missa/app-core';
import { shapeKey } from '@missa/chords';
import { useState } from 'react';
import { Button } from './button';
import { Muted } from './text';
import { OptionSheet } from './option-sheet';

export function CapoControl({
  accessibleLabel,
  soundKey,
  value,
  onChange,
}: {
  accessibleLabel?: string;
  soundKey: string;
  value: number;
  onChange: (fret: number) => void;
}) {
  const t = useMessages().capo;
  const label = (n: number) => (n === 0 ? t.none : t.fret(n));
  const summary = value > 0 ? t.summary(soundKey, value, shapeKey(soundKey, value)) : null;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={label(value)}
        accessibilityLabel={(accessibleLabel ?? t.label) + ' · ' + label(value)}
        variant="outline"
        onPress={() => setOpen(true)}
      />
      {summary && <Muted accessibilityLiveRegion="polite">{summary}</Muted>}
      <OptionSheet
        title={accessibleLabel ?? t.label}
        visible={open}
        value={String(value)}
        options={capoFrets.map((n) => ({ value: String(n), label: label(n) }))}
        onSelect={(n) => onChange(Number(n))}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
