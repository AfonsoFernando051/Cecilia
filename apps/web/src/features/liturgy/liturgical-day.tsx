import { liturgicalColors } from '@missa/design-tokens';
import {
  liturgicalColorLabels,
  seasonLabels,
  type LiturgicalColorName,
  type LiturgicalDay,
} from '@missa/domain';
import { MockBadge } from '../../components/mock-badge';

export function LiturgicalColorMark({ color }: { color: LiturgicalColorName }) {
  return (
    <span
      className="lit-mark"
      style={{ background: liturgicalColors[color] }}
      aria-hidden
      data-color={color}
    />
  );
}

/** Resumo do dia litúrgico; a cor aparece como marca e como texto. */
export function LiturgicalDaySummary({ day }: { day: LiturgicalDay | null }) {
  if (!day) {
    return (
      <p className="text-text-muted">
        Sem dados litúrgicos para esta data. A fonte litúrgica oficial ainda não foi definida.
      </p>
    );
  }
  return (
    <div className="grid gap-1">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-serif text-lg">{day.celebration}</span>
        {day.source.isMock && <MockBadge label="Calendário fictício" />}
      </p>
      <p className="flex items-center gap-2 text-sm text-text-muted">
        <LiturgicalColorMark color={day.color} />
        {seasonLabels[day.season]} · Cor litúrgica: {liturgicalColorLabels[day.color].toLowerCase()}
      </p>
    </div>
  );
}
