/** Origem fictícia, só para resolver o caminho: o que sair dela é outro site. */
const THIS_APP = 'https://cecilia.invalid';
const HOME = '/';

/**
 * O caminho de volta do afinador, como o modo músico pede (`?back=/play/…?item=3`). Só vale
 * dentro do app; qualquer outro endereço leva ao Início.
 */
export function backPathOf(back: string | null): string {
  if (!back) return HOME;
  let url: URL;
  try {
    url = new URL(back, THIS_APP);
  } catch {
    // Endereço malformado: não é caminho do app.
    return HOME;
  }
  return url.origin === THIS_APP ? `${url.pathname}${url.search}${url.hash}` : HOME;
}

/** O afinador aberto de um lugar do app, para onde o "Voltar" dele leva. */
export function tunerPath(back: string): string {
  return `/tuner?back=${encodeURIComponent(back)}`;
}
