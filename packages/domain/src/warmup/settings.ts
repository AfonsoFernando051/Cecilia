import { readTrackProgress, type VocalProgress } from '../training/progress';
import { VOCAL_TEMPOS, type VocalTempo, type VoiceRange } from './exercises';

/** Escolhas do Treino vocal no aparelho: não acompanham a conta. */
export interface VocalSettings {
  /** Sugerir o aquecimento antes dos eventos. */
  readonly suggest: boolean;
  readonly voice: VoiceRange;
  readonly tempo: VocalTempo;
  /** Onde a pessoa está em cada trilha; as que ela não começou ficam de fora. */
  readonly progress: VocalProgress;
  /** Eventos em que a pessoa tocou em "Agora não"; os mais recentes ficam. */
  readonly dismissed: readonly string[];
}

export const DEFAULT_VOCAL_SETTINGS: VocalSettings = {
  suggest: true,
  voice: 'medium',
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
  const { suggest, voice, tempo, progress, dismissed } = stored as Record<string, unknown>;
  return {
    suggest: typeof suggest === 'boolean' ? suggest : DEFAULT_VOCAL_SETTINGS.suggest,
    voice: isVoice(voice) ? voice : DEFAULT_VOCAL_SETTINGS.voice,
    tempo: isTempo(tempo) ? tempo : DEFAULT_VOCAL_SETTINGS.tempo,
    progress: readTrackProgress(progress),
    dismissed: Array.isArray(dismissed)
      ? dismissed.filter((id): id is string => typeof id === 'string').slice(-MAX_DISMISSED)
      : [],
  };
}
