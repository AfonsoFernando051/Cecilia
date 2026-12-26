/**
 * As cifras que uma música pode ter, na ordem em que aparecem (BR58). A completa é a principal:
 * toda música tem uma, e é ela que a busca, as playlists e as sugestões usam. "Só letra" não está
 * aqui porque não é enviada: sai da completa, sem os acordes.
 */
export const SHEET_KINDS = ['complete', 'simplified', 'riff'] as const;
export type SheetKind = (typeof SHEET_KINDS)[number];

/** A mais nova de cada tipo, a completa primeiro. A revisão numera todas as cifras da música. */
export function sheetsInUse<Sheet extends { readonly kind: SheetKind; readonly revision: number }>(
  published: readonly Sheet[],
): Sheet[] {
  return SHEET_KINDS.flatMap((kind) => {
    const [first, ...others] = published.filter((sheet) => sheet.kind === kind);
    if (!first) return [];
    return [others.reduce((a, b) => (b.revision > a.revision ? b : a), first)];
  });
}
