import { DEFAULT_VOCAL_SETTINGS, readVocalSettings, type VocalSettings } from '@missa/domain';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

/** Onde o aparelho guarda as escolhas do Treino vocal: preferência local, não da conta. */
export interface VocalSettingsStore {
  read(): Promise<VocalSettings | null>;
  write(settings: VocalSettings): Promise<void>;
}

interface VocalSettingsValue extends VocalSettings {
  /** Antes de o aparelho responder, a sugestão espera, para não piscar já dispensada. */
  readonly loaded: boolean;
  change(next: Partial<VocalSettings>): void;
}

const SettingsContext = createContext<VocalSettingsValue | null>(null);

/** Lembrar é conveniência: se o aparelho não ler nem guardar, vale a escolha desta visita. */
const keepInMemory = () => undefined;

export function VocalSettingsProvider({
  store,
  children,
}: {
  store: VocalSettingsStore;
  children: ReactNode;
}) {
  const [settings, setSettings] = useState(DEFAULT_VOCAL_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    store.read().then(
      (saved) => {
        if (saved) setSettings(saved);
        setLoaded(true);
      },
      () => setLoaded(true),
    );
  }, [store]);

  const change = (next: Partial<VocalSettings>) =>
    setSettings((current) => {
      const value = readVocalSettings({ ...current, ...next });
      store.write(value).then(keepInMemory, keepInMemory);
      return value;
    });

  return <SettingsContext value={{ ...settings, loaded, change }}>{children}</SettingsContext>;
}

/** Sem armazenamento (componente isolado), a escolha vale só enquanto a tela existir. */
export function useVocalSettings(): VocalSettingsValue {
  const provided = use(SettingsContext);
  const [local, setLocal] = useState(DEFAULT_VOCAL_SETTINGS);
  return (
    provided ?? {
      ...local,
      loaded: true,
      change: (next) => setLocal((current) => readVocalSettings({ ...current, ...next })),
    }
  );
}
