'use client';

import { paletteLabels, paletteNames, themes } from '@missa/design-tokens';
import type { CSSProperties } from 'react';
import { usePalette } from './use-palette';

export function PaletteChoice() {
  const { palette, setPalette } = usePalette();
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">Cores</legend>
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
            {paletteLabels[name]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
