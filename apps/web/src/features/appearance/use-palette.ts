import { defaultPaletteName, isPaletteName, type PaletteName } from '@missa/design-tokens';
import { useSyncExternalStore } from 'react';
import { PALETTE_STORAGE_KEY } from './palette-script';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A paleta em uso é a que está no `<html>`, de onde a folha de estilo a lê. */
function applied(): PaletteName {
  const { palette } = document.documentElement.dataset;
  return isPaletteName(palette) ? palette : defaultPaletteName;
}

function apply(palette: PaletteName) {
  document.documentElement.dataset.palette = palette;
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Armazenamento bloqueado pelo navegador: a escolha vale até a página ser recarregada.
  }
  listeners.forEach((listener) => listener());
}

/** Paleta de cores escolhida neste navegador. O claro e o escuro ficam com o next-themes. */
export function usePalette() {
  const palette = useSyncExternalStore(subscribe, applied, () => defaultPaletteName);
  return { palette, setPalette: apply };
}
