/** Forma de comparação da busca do catálogo: sem caixa, acentos ou espaços nas pontas (RF06). */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Onde o termo aparece num texto já normalizado (RF06), do melhor ao pior: a palavra inteira no
 * começo, a palavra inteira em outro lugar, o começo de uma palavra no começo do texto ("senhor"
 * em "senhora da…"), o começo de uma palavra em outro lugar, ou dentro de uma palavra ("senhor"
 * em "monsenhor"). Ordena os resultados e separa o que é ruído.
 */
export type SearchMatch = 'word-at-start' | 'word' | 'prefix-at-start' | 'prefix' | 'inside';

const BOUNDARY = '[^\\p{L}\\p{N}]';

export function searchMatch(text: string, term: string): SearchMatch | null {
  if (!text.includes(term)) return null;
  if (term === '') return 'word-at-start';
  const escaped = escapeRegExp(term);
  const test = (pattern: string) => new RegExp(pattern, 'u').test(text);
  if (test(`^${escaped}($|${BOUNDARY})`)) return 'word-at-start';
  if (test(`${BOUNDARY}${escaped}($|${BOUNDARY})`)) return 'word';
  if (text.startsWith(term)) return 'prefix-at-start';
  if (test(`${BOUNDARY}${escaped}`)) return 'prefix';
  return 'inside';
}

/** Ordem dos encontros, do melhor para o pior. */
export const SEARCH_MATCH_ORDER: Readonly<Record<SearchMatch, number>> = {
  'word-at-start': 0,
  word: 1,
  'prefix-at-start': 2,
  prefix: 3,
  inside: 4,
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
