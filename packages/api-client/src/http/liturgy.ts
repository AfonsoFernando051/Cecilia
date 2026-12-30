import {
  LITURGICAL_SEASONS,
  type EveningMass,
  type LiturgicalColorName,
  type LiturgicalDay,
  type LiturgyRef,
  type SuggestionReason,
  type SundayCycle,
} from '@missa/domain';
import type { LiturgyApi, SongSuggestion } from '../ports';
import { requester, type Send } from './http';
import { flag, listOf, oneOf, record, text } from './responses';
import { parseSong } from './songs';

const REASONS: readonly SuggestionReason[] = ['moment', 'season', 'celebration'];
const COLORS: readonly LiturgicalColorName[] = ['green', 'purple', 'white', 'red', 'rose'];

const CYCLES: readonly SundayCycle[] = ['A', 'B', 'C'];

/** O código não é conferido contra uma lista: um app antigo continua abrindo celebrações novas. */
function parseLiturgy(value: unknown): { liturgy?: LiturgyRef } {
  if (value === undefined) return {};
  const { celebration, cycle } = record(value);
  return {
    liturgy: {
      celebration: text(celebration),
      cycle: cycle === null ? null : oneOf(CYCLES, cycle),
    },
  };
}

function parseEvening(value: unknown): EveningMass {
  const { celebration, season, color, gloria, liturgy } = record(value);
  return {
    celebration: text(celebration),
    season: oneOf(LITURGICAL_SEASONS, season),
    color: oneOf(COLORS, color),
    gloria: flag(gloria),
    ...parseLiturgy(liturgy),
  };
}

function parseDay(value: unknown): LiturgicalDay {
  const { date, region, celebration, season, color, gloria, liturgy, source, notice, evening } =
    record(value);
  const { name, version, isMock, reviewed } = record(source);
  return {
    date: text(date),
    region: text(region),
    celebration: text(celebration),
    season: oneOf(LITURGICAL_SEASONS, season),
    color: oneOf(COLORS, color),
    gloria: flag(gloria),
    ...parseLiturgy(liturgy),
    source: {
      name: text(name),
      version: text(version),
      isMock: flag(isMock),
      reviewed: flag(reviewed),
    },
    ...(notice === undefined ? {} : { notice: text(notice) }),
    ...(evening === undefined ? {} : { evening: parseEvening(evening) }),
  };
}

function parseSuggestion(value: unknown): SongSuggestion {
  const { song, reasons } = record(value);
  return {
    song: parseSong(song),
    reasons: listOf((reason) => oneOf(REASONS, reason))(reasons),
  };
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** Calendário calculado e sugestões, ambos da API (ADR-023). */
export function createHttpLiturgyApi(send: Send): LiturgyApi {
  const ask = requester(send);
  return {
    day: (date) => ask(`/liturgy/days/${encodeURIComponent(date)}`, parseDay),
    month: (year, month) => ask(`/liturgy/months/${year}-${twoDigits(month)}`, listOf(parseDay)),
    suggestions: ({ date, moment }) =>
      ask(
        `/liturgy/suggestions?date=${encodeURIComponent(date)}&moment=${moment}`,
        listOf(parseSuggestion),
      ),
  };
}
