/** Forma de comparação da busca do catálogo: sem caixa, acentos ou espaços nas pontas (RF06). */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Onde o termo aparece num texto já normalizado (RF06): no começo, no começo de uma palavra ou
 * dentro de uma palavra ("senhor" em "monsenhor"). Ordena os resultados e separa o que é ruído.
 */
export type SearchMatch = 'start' | 'word' | 'inside';

export function searchMatch(text: string, term: string): SearchMatch | null {
  const at = text.indexOf(term);
  if (at === -1) return null;
  if (at === 0) return 'start';
  const wordStart = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(term)}`, 'u');
  return wordStart.test(text) ? 'word' : 'inside';
}

/** Ordem dos encontros, do melhor para o pior. */
export const SEARCH_MATCH_ORDER: Readonly<Record<SearchMatch, number>> = {
  start: 0,
  word: 1,
  inside: 2,
};

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Os itens que contêm o termo, do melhor encontro ao pior e, em cada grupo, na ordem do texto.
 * `textOf` dá o texto do item ainda sem normalizar (título e artista, por exemplo).
 */
export function sortBySearchMatch<T>(
  items: readonly T[],
  textOf: (item: T) => string,
  query: string,
): T[] {
  const term = normalizeSearchText(query);
  return items
    .map((item) => {
      const text = normalizeSearchText(textOf(item));
      return { item, text, match: searchMatch(text, term) };
    })
    .filter((entry): entry is { item: T; text: string; match: SearchMatch } => entry.match !== null)
    .sort(
      (a, b) =>
        SEARCH_MATCH_ORDER[a.match] - SEARCH_MATCH_ORDER[b.match] || a.text.localeCompare(b.text),
    )
    .map(({ item }) => item);
}
