import {
  generationHorizon,
  localDateOf,
  occurrenceDates,
  toUtcIso,
  type EventRecurrence,
  type MinistryEvent,
} from '@missa/domain';

/** Uma data da repetição que ainda não é um evento: aparece no calendário como prevista (BR42). */
export interface ProjectedOccurrence {
  readonly recurrence: EventRecurrence;
  /** AAAA-MM-DD no fuso da repetição. */
  readonly date: string;
  readonly startsAt: string;
}

/**
 * As datas do período, depois dos 90 dias, que a repetição ainda vai ter. Até lá o servidor já
 * criou as ocorrências: a data movida ou cancelada não volta como prevista. A próxima, que existe
 * mesmo além dos 90 dias, também não.
 */
export function projectedOccurrences(
  recurrences: readonly EventRecurrence[],
  events: readonly MinistryEvent[],
  { from, to }: { readonly from: string; readonly to: string },
  now: Date,
): ProjectedOccurrence[] {
  return recurrences
    .filter(({ endedAt }) => endedAt === null)
    .flatMap((recurrence) => {
      const existing = new Set(
        events
          .filter(({ recurrenceId }) => recurrenceId === recurrence.id)
          // A data da regra: a ocorrência movida para outro dia ainda ocupa a dela.
          .map(
            ({ recurrenceDate, startsAt }) =>
              recurrenceDate ?? localDateOf(startsAt, recurrence.timezone),
          ),
      );
      const horizon = generationHorizon(recurrence.timezone, now);
      return occurrenceDates(recurrence.rule, from, to).flatMap((date) => {
        const startsAt = toUtcIso(date, recurrence.startTime, recurrence.timezone);
        const ahead = date > horizon && !existing.has(date);
        return ahead && startsAt !== null ? [{ recurrence, date, startsAt }] : [];
      });
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
