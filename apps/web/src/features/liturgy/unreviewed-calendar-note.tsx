'use client';

import { useMessages } from '@missa/app-core';
import { Info } from 'lucide-react';

/**
 * O aviso do calendário calculado em uma linha; o porquê fica guardado, para quem quiser ler.
 * Antes o texto inteiro se repetia no evento e no Calendário.
 */
export function UnreviewedCalendarNote() {
  const t = useMessages().unreviewedCalendar;
  return (
    <details className="text-sm text-muted-foreground">
      <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 lg:min-h-9">
        <Info aria-hidden size={16} strokeWidth={1.75} />
        {t.summary}
        <span className="font-semibold text-primary">· {t.more}</span>
      </summary>
      <p className="mt-1">{t.detail}</p>
    </details>
  );
}
