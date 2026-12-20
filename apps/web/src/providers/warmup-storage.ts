import { DEFAULT_VOCAL_SETTINGS, readVocalSettings, type VocalSettings } from '@missa/domain';

/** Escolhas do Treino vocal neste navegador: não acompanham a conta. */
export type WarmupSettings = VocalSettings;
export const DEFAULT_WARMUP_SETTINGS = DEFAULT_VOCAL_SETTINGS;

const KEY = '@app:warmup:v1';

let memory: WarmupSettings = DEFAULT_WARMUP_SETTINGS;
let cached: { raw: string | null; value: WarmupSettings } | null = null;
const listeners = new Set<() => void>();

function parse(raw: string | null): WarmupSettings {
  if (raw === null) return DEFAULT_WARMUP_SETTINGS;
  try {
    return readVocalSettings(JSON.parse(raw));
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
  const value = readVocalSettings({ ...readWarmupSettings(), ...change });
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
