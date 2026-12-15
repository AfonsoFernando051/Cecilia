'use client';

import { useMessages } from '@missa/app-core';
import { useId } from 'react';
import { PaletteChoice } from './palette-choice';
import { ThemeChoice } from './theme-choice';

/** O tema e as cores, guardados neste navegador. */
export function AppearanceSection() {
  const t = useMessages();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-3">
      <h2 id={titleId}>{t.profile.appearance}</h2>
      <div className="panel grid grid-cols-[repeat(auto-fit,minmax(min(20rem,100%),1fr))] gap-x-8 gap-y-5 p-4">
        <ThemeChoice />
        <PaletteChoice />
      </div>
    </section>
  );
}
