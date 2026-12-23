import { readTrackProgress, type VocalProgress } from '../training/progress';
import { VOCAL_TEMPOS, type VocalTempo, type Voice, type VoiceRange } from './exercises';
import { readSpan, type VocalSpan } from './span';

/** Escolhas do Treino vocal no aparelho: não acompanham a conta. */
export interface VocalSettings {
  /** Sugerir o aquecimento antes dos eventos. */
  readonly suggest: boolean;
  readonly voice: VoiceRange;
  /** A extensão da pessoa; com ela, a altura escolhida em `voice` não vale. */
  readonly span: VocalSpan | null;
  readonly tempo: VocalTempo;
  /** Onde a pessoa está em cada trilha; as que ela não começou ficam de fora. */
  readonly progress: VocalProgress;
  /** Eventos em que a pessoa tocou em "Agora não"; os mais recentes ficam. */
  readonly dismissed: readonly string[];
}

export const DEFAULT_VOCAL_SETTINGS: VocalSettings = {
  suggest: true,
  voice: 'medium',
  span: null,
  tempo: 'normal',
  progress: {},
  dismissed: [],
};

const MAX_DISMISSED = 30;
const isVoice = (value: unknown): value is VoiceRange =>
  value === 'low' || value === 'medium' || value === 'high';

const isTempo = (value: unknown): value is VocalTempo =>
  (VOCAL_TEMPOS as readonly unknown[]).includes(value);

/** Lê o que o aparelho guardou: escolhas que não se reconhecem voltam ao padrão. */
export function readVocalSettings(stored: unknown): VocalSettings {
  if (typeof stored !== 'object' || stored === null) return DEFAULT_VOCAL_SETTINGS;
  const { suggest, voice, span, tempo, progress, dismissed } = stored as Record<string, unknown>;
  return {
    suggest: typeof suggest === 'boolean' ? suggest : DEFAULT_VOCAL_SETTINGS.suggest,
    voice: isVoice(voice) ? voice : DEFAULT_VOCAL_SETTINGS.voice,
    span: readSpan(span),
    tempo: isTempo(tempo) ? tempo : DEFAULT_VOCAL_SETTINGS.tempo,
    progress: readTrackProgress(progress),
    dismissed: Array.isArray(dismissed)
      ? dismissed.filter((id): id is string => typeof id === 'string').slice(-MAX_DISMISSED)
      : [],
  };
}

/** A voz com que os exercícios são feitos. */
export const voiceOf = ({ span, voice }: Pick<VocalSettings, 'span' | 'voice'>): Voice =>
  span ?? voice;

/**
 * A mudança de guardar ou apagar a extensão. A trilha de extensão recomeça: o que a pessoa
 * conquistou nela já está dentro da nova medida, e somar de novo passaria do conforto.
 */
export function withSpan(
  { progress }: Pick<VocalSettings, 'progress'>,
  span: VocalSpan | null,
): Pick<VocalSettings, 'span' | 'progress'> {
  return {
    span,
    progress: Object.fromEntries(Object.entries(progress).filter(([track]) => track !== 'range')),
  };
}
