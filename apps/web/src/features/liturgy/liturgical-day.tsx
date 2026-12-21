'use client';

import { type LiturgicalColorName, type LiturgicalDay } from '@missa/domain';
import { MockBadge } from '../../components/mock-badge';
import { UnreviewedCalendarNote } from './unreviewed-calendar-note';
import { useMessages } from '@missa/app-core';

const MARK_CLASS: Readonly<Record<LiturgicalColorName, string>> = {
  purple: 'bg-liturgical-violet',
  rose: 'bg-liturgical-rose',
  white: 'bg-liturgical-white',
  green: 'bg-liturgical-green',
  red: 'bg-liturgical-red',
};

export function LiturgicalColorMark({ color }: { color: LiturgicalColorName }) {
  return <span className={`lit-mark ${MARK_CLASS[color]}`} aria-hidden data-color={color} />;
}

/** Resumo do dia litúrgico; a cor aparece como marca e como texto. */
/**
 * `sourceNote` desligado onde a página já diz, no topo, que o calendário é calculado (Calendário).
 */
export function LiturgicalDaySummary({
  day,
  sourceNote = true,
}: {
  day: LiturgicalDay | null;
  sourceNote?: boolean;
}) {
  const t = useMessages();
  if (!day) {
    return <p className="text-muted-foreground">{t.liturgy.noData}</p>;
  }
  return (
    <div className="grid gap-1">
      <p className="flex flex-wrap items-center gap-2">
        <span className="text-lg">{day.celebration}</span>
        {day.source.isMock && <MockBadge label={t.liturgy.mockCalendar} />}
      </p>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <LiturgicalColorMark color={day.color} />
        {t.liturgy.seasonAndColor(
          t.seasons[day.season],
          t.liturgicalColors[day.color].toLowerCase(),
        )}
      </p>
      {day.notice && <p className="text-sm">{day.notice}</p>}
      {sourceNote && !day.source.isMock && !day.source.reviewed && <UnreviewedCalendarNote />}
    </div>
  );
}
