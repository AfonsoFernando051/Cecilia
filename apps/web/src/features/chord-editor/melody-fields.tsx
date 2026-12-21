'use client';

import { useMessages } from '@missa/app-core';
import type { ComponentProps } from 'react';
import { MelodyNotes } from '../../components/melody-notes';

/** As notas extremas da melodia no envio de uma cifra: opcionais (BR54). */
export function MelodyFields(props: ComponentProps<typeof MelodyNotes>) {
  const t = useMessages().melody;
  return (
    <fieldset className="grid gap-2">
      <legend className="font-semibold">{t.title}</legend>
      <p className="field-hint">{t.hint}</p>
      <MelodyNotes {...props} />
    </fieldset>
  );
}
