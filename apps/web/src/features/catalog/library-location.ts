'use client';

/** O último ponto visto da Biblioteca, para o "Voltar" da música levar de volta a ele. */
import { useSyncExternalStore } from 'react';

const KEY = 'cecilia.library';
const HOME = '/songs';

export function rememberLibraryHref(href: string): void {
  try {
    window.sessionStorage.setItem(KEY, href);
  } catch {
    // Sem armazenamento na aba, o "Voltar" leva ao início da Biblioteca.
  }
}

export function rememberedLibraryHref(): string {
  try {
    const href = window.sessionStorage.getItem(KEY);
    return href === HOME || href?.startsWith(`${HOME}?`) ? href : HOME;
  } catch {
    return HOME;
  }
}

const neverChanges = () => () => undefined;

export function useLibraryHref(): string {
  return useSyncExternalStore(neverChanges, rememberedLibraryHref, () => HOME);
}
