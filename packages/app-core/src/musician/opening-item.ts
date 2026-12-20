interface OpeningChoice {
  /** A música tocada no repertório do evento (RF46). Vale mais que a posição. */
  readonly itemKey?: string | undefined;
  /** A posição, a partir de 1. */
  readonly position?: number | undefined;
}

interface OpeningItem {
  readonly position: number;
  /** A música escolhida não está na lista que abriu: melhor avisar do que tocar outra por ela. */
  readonly missing: boolean;
}

/**
 * Onde o modo músico começa. A lista que ele abre pode não ser a que a pessoa viu: a cópia do
 * aparelho pode ser de uma revisão anterior, e uma música retirada do catálogo sai do pacote.
 */
export function openingItem(
  items: readonly { readonly itemKey: string }[],
  { itemKey, position = 1 }: OpeningChoice,
): OpeningItem {
  if (itemKey === undefined) return { position, missing: false };
  const index = items.findIndex((item) => item.itemKey === itemKey);
  return index < 0 ? { position: 1, missing: true } : { position: index + 1, missing: false };
}
