'use client';

import { useEventDateParts, useMessages } from '@missa/app-core';
import { paletteNames, themes, type PaletteName } from '@missa/design-tokens';
import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CalendarPage } from '../events/calendar-page';
import { ChoiceCard } from './choice-card';
import { usePalette } from './use-palette';

/** O Natal: uma data que todo mundo reconhece, na folhinha que mostra as cores. */
const SAMPLE_DATE = '2026-12-25T12:00:00.000Z';

/** As cores do app. Cada opção mostra as dela, no claro ou no escuro, como a página estiver. */
export function PaletteChoice() {
  const t = useMessages();
  const { palette, setPalette } = usePalette();
  const sample = useEventDateParts()(SAMPLE_DATE, 'UTC');
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">{t.profile.colors}</legend>
      <div className="grid grid-cols-2 gap-2">
        {paletteNames.map((name) => (
          <ChoiceCard
            key={name}
            group="palette"
            checked={palette === name}
            onChoose={() => setPalette(name)}
            className="min-h-16 items-center gap-2.5 px-2.5 py-2"
          >
            <span data-sample aria-hidden className="palette-sample" style={sampleColors(name)}>
              <CalendarPage date={sample} size="mini" tone="now" />
            </span>
            <span className="min-w-0 flex-1">{t.profile.palettes[name]}</span>
            {palette === name && (
              <Check aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-primary" />
            )}
          </ChoiceCard>
        ))}
      </div>
    </fieldset>
  );
}

/** As duas versões da paleta: a folha de estilo usa a do modo em que a página está. */
function sampleColors(name: PaletteName): CSSProperties {
  const { light, dark } = themes[name];
  return {
    '--sample-light': light.primary,
    '--sample-light-text': light.primaryForeground,
    '--sample-dark': dark.primary,
    '--sample-dark-text': dark.primaryForeground,
  } as CSSProperties;
}
