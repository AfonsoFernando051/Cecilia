import type { SuggestionReason } from '@missa/domain';
import type { LiturgyApi, SongSuggestion } from '../ports';
import { ApiError } from '../errors';
import { requester, type Send } from './http';
import { listOf, oneOf, record } from './responses';
import { parseSong } from './songs';

const REASONS: readonly SuggestionReason[] = ['moment', 'season', 'celebration'];

function parseSuggestion(value: unknown): SongSuggestion {
  const { song, reasons } = record(value);
  return {
    song: parseSong(song),
    reasons: listOf((reason) => oneOf(REASONS, reason))(reasons),
  };
}

const unavailable = async (): Promise<never> => {
  throw new ApiError('unavailable');
};

/**
 * Só as sugestões por momento vêm da API. Sem fonte litúrgica (DEM-005), o calendário
 * continua indisponível.
 */
export function createHttpLiturgyApi(send: Send): LiturgyApi {
  const ask = requester(send);
  return {
    day: unavailable,
    month: unavailable,
    suggestions: ({ date, moment }) =>
      ask(
        `/liturgy/suggestions?date=${encodeURIComponent(date)}&moment=${moment}`,
        listOf(parseSuggestion),
      ),
  };
}
