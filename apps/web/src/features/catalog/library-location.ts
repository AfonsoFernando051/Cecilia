'use client';

/**
 * O ponto da Biblioteca de onde a música ou o artista foi aberto. Vai no endereço (`?back=`),
 * como o "Voltar" do afinador: cada entrada do histórico guarda o seu, recarregar mantém, e a
 * página aberta diretamente, ou de outra tela, leva ao início da Biblioteca.
 */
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
  return library === LIBRARY ? path : `${path}?back=${encodeURIComponent(library)}`;
}

/** O ponto da Biblioteca que esta tela recebeu no endereço. */
export function useLibraryBack(): string {
  return libraryBackOf(useSearchParams().get('back'));
}
