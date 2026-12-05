/** Forma de comparação da busca do catálogo: sem caixa, acentos ou espaços nas pontas (RF06). */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
