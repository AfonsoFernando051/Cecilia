import type { VoiceRange } from '@missa/domain';

/** Preferências do aquecimento vocal neste navegador: não acompanham a conta. */
export interface WarmupSettings {
  readonly suggest: boolean;
  readonly voice: VoiceRange;
  /** Eventos em que a pessoa tocou em "Agora não"; os mais recentes ficam. */
  readonly dismissed: readonly string[];
}

const KEY = '@app:warmup:v1';
const MAX_DISMISSED = 30;
export const DEFAULT_WARMUP_SETTINGS: WarmupSettings = {
  suggest: true,
  voice: 'medium',
  dismissed: [],
};

let memory: WarmupSettings = DEFAULT_WARMUP_SETTINGS;
let cached: { raw: string | null; value: WarmupSettings } | null = null;
const listeners = new Set<() => void>();

const isVoice = (value: unknown): value is VoiceRange =>
  value === 'low' || value === 'medium' || value === 'high';

function parse(raw: string | null): WarmupSettings {
  if (raw === null) return DEFAULT_WARMUP_SETTINGS;
  try {
    const stored: unknown = JSON.parse(raw);
    if (typeof stored !== 'object' || stored === null) return DEFAULT_WARMUP_SETTINGS;
    const { suggest, voice, dismissed } = stored as Record<string, unknown>;
    return {
      suggest: typeof suggest === 'boolean' ? suggest : DEFAULT_WARMUP_SETTINGS.suggest,
      voice: isVoice(voice) ? voice : DEFAULT_WARMUP_SETTINGS.voice,
      dismissed: Array.isArray(dismissed)
        ? dismissed.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return DEFAULT_WARMUP_SETTINGS;
  }
}

/** O mesmo objeto enquanto nada muda, como o `useSyncExternalStore` pede. */
export function readWarmupSettings(): WarmupSettings {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return memory;
  }
  if (cached?.raw !== raw) cached = { raw, value: parse(raw) };
  return cached.value;
}

export function writeWarmupSettings(change: Partial<WarmupSettings>) {
  const next = { ...readWarmupSettings(), ...change };
  const value = { ...next, dismissed: next.dismissed.slice(-MAX_DISMISSED) };
  memory = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Sem armazenamento, a escolha vale até fechar a aba.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeWarmupSettings(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
