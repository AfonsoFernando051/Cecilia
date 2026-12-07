import type { CatalogSong } from '../catalog/types';
import { massMoments } from '../liturgy/mass-structure';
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

/** As celebrações que uma Missa da data pode ser: a do dia e, havendo, a da noite. */
const massesOf = (day: LiturgicalDay | null) =>
  day ? [day, ...(day.evening ? [day.evening] : [])] : [];

function isCandidate(song: CatalogSong, moment: LiturgicalMoment, day: LiturgicalDay | null) {
  if (song.status !== 'published' || !song.tags.moments.includes(moment)) return false;
  const { seasons } = song.tags;
  return (
    day === null || seasons.length === 0 || massesOf(day).some((m) => seasons.includes(m.season))
  );
}

function score(song: CatalogSong, day: LiturgicalDay | null): Suggestion {
  const reasons: SuggestionReason[] = ['moment'];
  const masses = massesOf(day);
  let total = 0;
  if (masses.some((mass) => song.tags.seasons.includes(mass.season))) {
    reasons.push('season');
    total += SEASON_WEIGHT;
  }
  if (masses.some((mass) => song.tags.celebrations.includes(mass.celebration))) {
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
  // Momento que a Missa da data não tem, como o Glória na Quaresma (BR08).
  if (!massMoments(day).includes(moment)) return [];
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
