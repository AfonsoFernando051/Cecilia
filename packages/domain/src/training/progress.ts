import { isMostlyDone } from '../warmup/session';
import { VOCAL_TRACKS, levelsOf, type VocalTrack } from './tracks';

/** Onde a pessoa está numa trilha. Fica no aparelho, como as outras escolhas do Treino vocal. */
export interface TrackProgress {
  /** O nível que ela treina, a partir de zero. */
  readonly level: number;
  /** Sessões confortáveis neste nível. */
  readonly comfortable: number;
  /** O último dia em que uma sessão contou, como `2026-12-21`. */
  readonly countedOn: string | null;
}

export type VocalProgress = Readonly<Partial<Record<VocalTrack, TrackProgress>>>;

export const NEW_TRACK: TrackProgress = { level: 0, comfortable: 0, countedOn: null };

/** Sessões confortáveis, em dias diferentes, para passar de nível. */
export const SESSIONS_PER_LEVEL = 3;

/** Como a voz ficou, dito pela pessoa: o app não mede nem julga. */
export type SessionFeeling = 'comfortable' | 'hard' | 'discomfort';

export type SessionOutcome =
  'counted' | 'level-up' | 'top-level' | 'already-today' | 'too-short' | 'kept' | 'eased';

export interface FinishedSession {
  readonly feeling: SessionFeeling;
  /** Segundos em que o tempo correu e a duração prevista, para não contar o que foi pulado. */
  readonly practiced: number;
  readonly total: number;
  readonly now: Date;
}

export interface RecordedSession {
  readonly progress: TrackProgress;
  readonly outcome: SessionOutcome;
}

const twoDigits = (value: number) => String(value).padStart(2, '0');
/** O dia no fuso do aparelho. */
const dayOf = (date: Date) =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

const lastLevel = (track: VocalTrack) => levelsOf(track).length - 1;

function countComfortable(
  track: VocalTrack,
  progress: TrackProgress,
  today: string,
): RecordedSession {
  const comfortable = Math.min(progress.comfortable + 1, SESSIONS_PER_LEVEL);
  const counted = { ...progress, comfortable, countedOn: today };
  if (comfortable < SESSIONS_PER_LEVEL) return { progress: counted, outcome: 'counted' };
  if (progress.level >= lastLevel(track)) return { progress: counted, outcome: 'top-level' };
  return {
    progress: { ...counted, level: progress.level + 1, comfortable: 0 },
    outcome: 'level-up',
  };
}

/**
 * O que muda depois de uma sessão. Confortável conta uma vez por dia e, somadas algumas, sobe de
 * nível; puxada mantém; a que incomodou volta um nível, mesmo que tenha sido curta.
 */
export function recordSession(
  track: VocalTrack,
  progress: TrackProgress,
  { feeling, practiced, total, now }: FinishedSession,
): RecordedSession {
  if (feeling === 'discomfort') {
    const eased = { ...progress, level: Math.max(0, progress.level - 1), comfortable: 0 };
    return { progress: eased, outcome: 'eased' };
  }
  if (feeling === 'hard') return { progress, outcome: 'kept' };
  if (!isMostlyDone(practiced, total)) return { progress, outcome: 'too-short' };
  const today = dayOf(now);
  if (progress.countedOn === today) return { progress, outcome: 'already-today' };
  return countComfortable(track, progress, today);
}

/** Os níveis à escolha: todos, menos na extensão, em que o agudo só se alarga treinando. */
export function selectableLevels(track: VocalTrack, progress: TrackProgress): readonly number[] {
  const highest = track === 'range' ? progress.level : lastLevel(track);
  return Array.from({ length: highest + 1 }, (_, level) => level);
}

/** Troca de nível e recomeça a contagem; um nível que não está à escolha não muda nada. */
export function chooseLevel(
  track: VocalTrack,
  progress: TrackProgress,
  level: number,
): TrackProgress {
  if (level === progress.level || !selectableLevels(track, progress).includes(level)) {
    return progress;
  }
  return { ...progress, level, comfortable: 0 };
}

const isWhole = (value: unknown): value is number => Number.isInteger(value);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function readOne(track: VocalTrack, stored: unknown): TrackProgress | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const { level, comfortable, countedOn } = stored as Record<string, unknown>;
  if (!isWhole(level) || level < 0 || level > lastLevel(track)) return null;
  return {
    level,
    comfortable: isWhole(comfortable) ? Math.min(Math.max(comfortable, 0), SESSIONS_PER_LEVEL) : 0,
    countedOn: typeof countedOn === 'string' && DAY.test(countedOn) ? countedOn : null,
  };
}

/** Lê o que o aparelho guardou; uma trilha que não se reconhece recomeça do zero. */
export function readTrackProgress(stored: unknown): VocalProgress {
  if (typeof stored !== 'object' || stored === null) return {};
  const known = VOCAL_TRACKS.flatMap((track) => {
    const progress = readOne(track, (stored as Record<string, unknown>)[track]);
    return progress ? [[track, progress] as const] : [];
  });
  return Object.fromEntries(known);
}
