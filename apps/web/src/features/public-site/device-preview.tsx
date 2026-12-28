'use client';

import {
  defaultPaletteName,
  isPaletteName,
  paletteNames,
  type PaletteName,
} from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import { useState } from 'react';

export function DevicePreview() {
  const [palette, setPalette] = useState<PaletteName>(defaultPaletteName);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const suffix = palette === 'cecilia' && theme === 'light' ? '' : `-${palette}-${theme}`;
  return (
    <figure className="mx-auto w-full max-w-2xl">
      <div className="relative pb-[6%] pt-[4%]">
        <div className="ml-[4%] w-[81%] rounded-t-[5%_8%] border border-slate-400 bg-slate-950 p-[1.3%] pb-[2%]">
          <img
            src={`/brand/cecilia-computador${suffix}.png`}
            width={1280}
            height={800}
            alt={t.about.desktopPreview}
            className="w-full rounded-[2%_3%]"
          />
        </div>
        <div className="flex aspect-[40/1] w-[89%] justify-center rounded-b-[2%_75%] bg-gradient-to-b from-slate-200 to-slate-500">
          <span className="h-1/2 w-1/6 rounded-b-full bg-slate-500" />
        </div>
        <div className="absolute bottom-0 right-0 w-[27%] rounded-[14%_7%] border border-slate-400 bg-slate-950 p-[0.9%] shadow-xl">
          <img
            src={`/brand/cecilia-celular${suffix}.png`}
            width={390}
            height={844}
            alt={t.about.phonePreview}
            className="w-full rounded-[11%_5%]"
          />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <select
          aria-label={t.profile.colors}
          value={palette}
          onChange={({ target }) => {
            if (isPaletteName(target.value)) setPalette(target.value);
          }}
          className="rounded-lg text-sm"
        >
          {paletteNames.map((name) => (
            <option key={name} value={name}>
              {t.profile.palettes[name]}
            </option>
          ))}
        </select>
        <div
          role="group"
          aria-label={t.profile.shortTheme}
          className="flex rounded-lg border border-slate-400 p-0.5"
        >
          {(['light', 'dark'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={theme === mode}
              onClick={() => setTheme(mode)}
              className="min-h-11 cursor-pointer rounded-md px-3 text-sm font-semibold aria-pressed:bg-[var(--brand-gold)] aria-pressed:text-[#13213e]"
            >
              {t.profile.themes[mode]}
            </button>
          ))}
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-[var(--brand-muted)]">
        {t.about.previewCaption}
      </figcaption>
    </figure>
  );
}
