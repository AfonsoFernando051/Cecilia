import {
  liturgicalColorLabels,
  seasonLabels,
  UNREVIEWED_CALENDAR_NOTE,
  type LiturgicalColorName,
  type LiturgicalDay,
} from '@missa/domain';
import { MockBadge } from '../../components/mock-badge';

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
export function LiturgicalDaySummary({ day }: { day: LiturgicalDay | null }) {
  if (!day) {
    return <p className="text-muted-foreground">Sem dados litúrgicos para esta data.</p>;
  }
  return (
    <div className="grid gap-1">
      <p className="flex flex-wrap items-center gap-2">
        <span className="text-lg">{day.celebration}</span>
        {day.source.isMock && <MockBadge label="Calendário fictício" />}
      </p>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <LiturgicalColorMark color={day.color} />
        {seasonLabels[day.season]} · Cor litúrgica: {liturgicalColorLabels[day.color].toLowerCase()}
      </p>
      {day.notice && <p className="text-sm">{day.notice}</p>}
      {!day.source.isMock && !day.source.reviewed && (
        <p className="text-sm text-muted-foreground">{UNREVIEWED_CALENDAR_NOTE}</p>
      )}
    </div>
  );
}
