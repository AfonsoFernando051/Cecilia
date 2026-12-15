import { isEventEditable } from './editing';
import { eventPhase, type EventPhase } from './period';
import type { MinistryEvent } from './types';

/** Quantas datas um evento pode ter, contando a primeira (BR39). */
export const EVENT_DATES_MAX = 50;

type EventDatesError = 'duplicate-event-date' | 'too-many-event-dates';

type SeriesDate = Pick<MinistryEvent, 'id' | 'seriesId'>;

/**
 * O que une as datas do mesmo evento: o id da primeira. É também o id do repertório e da cópia no
 * aparelho, que são um só para todas (BR39).
 */
export const seriesIdOf = ({ id, seriesId }: SeriesDate): string => seriesId ?? id;

/** As datas do mesmo evento, da primeira à última; só ele mesmo quando não se repete. */
export function datesOfEvent<E extends SeriesDate & Pick<MinistryEvent, 'startsAt'>>(
  events: readonly E[],
  event: E,
): E[] {
  const others = events.filter(
    (other) => other.id !== event.id && seriesIdOf(other) === seriesIdOf(event),
  );
  return [event, ...others].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/** Os eventos, cada um com as suas datas, na ordem em que aparecem. */
export function groupBySeries<E extends SeriesDate>(events: readonly E[]): E[][] {
  const groups = new Map<string, E[]>();
  for (const event of events) {
    const id = seriesIdOf(event);
    groups.set(id, [...(groups.get(id) ?? []), event]);
  }
  return [...groups.values()];
}

/**
 * Das datas em ordem, a que interessa agora: a que está acontecendo, a próxima ou, passadas todas,
 * a última. Entre as em andamento vale a que começou por último, como no Início (`homeAgenda`).
 */
export function relevantDate<E extends Parameters<typeof eventPhase>[0]>(
  dates: readonly E[],
  now: Date,
): E | undefined {
  const inPhase = (phase: EventPhase) => dates.filter((date) => eventPhase(date, now) === phase);
  return inPhase('in-progress').at(-1) ?? inPhase('upcoming')[0] ?? dates.at(-1);
}

/** Duas datas no mesmo instante são engano: o evento apareceria duas vezes na agenda. */
export function checkEventDates(starts: readonly string[]): EventDatesError | null {
  if (starts.length > EVENT_DATES_MAX) return 'too-many-event-dates';
  const instants = starts.map((start) => Date.parse(start));
  return new Set(instants).size === instants.length ? null : 'duplicate-event-date';
}

/**
 * Se uma data, nova ou remarcada, cabe junto das outras do evento. As canceladas não contam: o
 * cancelamento é definitivo (BR10), e a data cancelada por engano volta como data nova.
 */
export function checkAnotherEventDate(
  others: readonly Pick<MinistryEvent, 'startsAt' | 'status'>[],
  startsAt: string,
): EventDatesError | null {
  const standing = others.filter(isEventEditable).map((date) => date.startsAt);
  return checkEventDates([...standing, startsAt]);
}
