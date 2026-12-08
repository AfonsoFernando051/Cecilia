'use client';

import { useMessages } from '@missa/app-core';
import { paletteNames, themes } from '@missa/design-tokens';
import type { CSSProperties } from 'react';
import { usePalette } from './use-palette';

export function PaletteChoice() {
  const t = useMessages();
  const { palette, setPalette } = usePalette();
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">{t.profile.colors}</legend>
      <div className="grid grid-cols-2 gap-2">
        {paletteNames.map((name) => (
          <label key={name} className="palette-option">
            <input
              type="radio"
              name="palette"
              checked={palette === name}
              onChange={() => setPalette(name)}
            />
            <span
              data-swatch
              aria-hidden
              className="palette-swatch"
              style={{ '--swatch': themes[name].light.primary } as CSSProperties}
            />
            {t.profile.palettes[name]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
