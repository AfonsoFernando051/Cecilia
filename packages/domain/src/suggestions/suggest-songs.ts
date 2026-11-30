import type { CatalogSong } from '../catalog/types';
import type { LiturgicalDay, LiturgicalMoment } from '../liturgy/types';

export type SuggestionReason = 'moment' | 'season' | 'celebration';

export interface Suggestion {
  readonly songId: string;
  readonly score: number;
  readonly reasons: readonly SuggestionReason[];
}

export interface SuggestionInput {
  readonly moment: LiturgicalMoment;
  readonly day: LiturgicalDay | null;
  readonly songs: readonly CatalogSong[];
  readonly limit?: number;
}

const SEASON_WEIGHT = 2;
const CELEBRATION_WEIGHT = 3;

function isCandidate(song: CatalogSong, moment: LiturgicalMoment, day: LiturgicalDay | null) {
  if (song.status !== 'published' || !song.tags.moments.includes(moment)) return false;
  const { seasons } = song.tags;
  return day === null || seasons.length === 0 || seasons.includes(day.season);
}

function score(song: CatalogSong, day: LiturgicalDay | null): Suggestion {
  const reasons: SuggestionReason[] = ['moment'];
  let total = 0;
  if (day && song.tags.seasons.includes(day.season)) {
    reasons.push('season');
    total += SEASON_WEIGHT;
  }
  if (day && song.tags.celebrations.includes(day.celebration)) {
    reasons.push('celebration');
    total += CELEBRATION_WEIGHT;
  }
  return { songId: song.id, score: total, reasons };
}

/**
 * Sugestões determinísticas e explicáveis (RF13, BR09): só músicas publicadas,
 * marcadas para o momento e compatíveis com o tempo litúrgico. Sem IA.
 */
export function suggestSongs({ moment, day, songs, limit }: SuggestionInput): Suggestion[] {
  const titles = new Map(songs.map((song) => [song.id, song.title]));
  const ranked = songs
    .filter((song) => isCandidate(song, moment, day))
    .map((song) => score(song, day))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (titles.get(a.songId) ?? '').localeCompare(titles.get(b.songId) ?? '', 'pt-BR'),
    );
  return limit === undefined ? ranked : ranked.slice(0, limit);
}
