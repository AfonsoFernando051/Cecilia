'use client';

/**
 * O ponto da Biblioteca de onde a música ou o artista foi aberto. Vai no endereço (`?back=`),
 * como o "Voltar" do afinador: cada entrada do histórico guarda o seu, recarregar mantém, e a
 * página aberta diretamente, ou de outra tela, leva ao início da Biblioteca.
 */
import type { SheetView } from '@missa/app-core';
import { useSearchParams } from 'next/navigation';

const LIBRARY = '/songs';
/** Origem fictícia, só para resolver o caminho: o que sair dela é outro site. */
const THIS_APP = 'https://cecilia.invalid';

/** Só um endereço da própria Biblioteca; qualquer outro, ou nenhum, leva ao início dela. */
export function libraryBackOf(back: string | null): string {
  if (!back) return LIBRARY;
  let url: URL;
  try {
    url = new URL(back, THIS_APP);
  } catch {
    // Endereço malformado: não é a Biblioteca.
    return LIBRARY;
  }
  return url.origin === THIS_APP && url.pathname === LIBRARY ? `${LIBRARY}${url.search}` : LIBRARY;
}

/** O caminho de uma tela aberta da Biblioteca, levando o ponto de onde saiu. */
export function fromLibrary(path: string, library: string): string {
  if (library === LIBRARY) return path;
  return `${path}${path.includes('?') ? '&' : '?'}back=${encodeURIComponent(library)}`;
}

/** O parâmetro do endereço que diz qual cifra da música abrir (BR58); sem ele, a completa. */
export const SHEET_PARAM = 'version';

export const withSheet = (path: string, view: SheetView): string =>
  view === 'complete' ? path : `${path}?${SHEET_PARAM}=${view}`;

/** O ponto da Biblioteca que esta tela recebeu no endereço. */
export function useLibraryBack(): string {
  return libraryBackOf(useSearchParams().get('back'));
}
