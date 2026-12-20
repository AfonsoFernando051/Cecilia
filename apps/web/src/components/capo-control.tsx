import { capoFrets, useMessages } from '@missa/app-core';
import { shapeKey } from '@missa/chords';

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
  return (
    <div className="grid gap-1">
      <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        {t.label}
        <select
          aria-label={accessibleLabel}
          value={value}
          onChange={(event) => onChange(Number(event.currentTarget.value))}
        >
          {capoFrets.map((n) => (
            <option key={n} value={n}>
              {label(n)}
            </option>
          ))}
        </select>
      </label>
      {summary && (
        <p aria-live="polite" className="text-sm font-medium">
          {summary}
        </p>
      )}
    </div>
  );
}
