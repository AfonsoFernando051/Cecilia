type Node = { props?: Record<string, unknown>; children?: ReadonlyArray<Node | string> | null };

const ANNOUNCED = ['accessibilityLabel', 'accessibilityHint', 'placeholder', 'title'];

function collect(node: Node | string, texts: string[]) {
  if (typeof node === 'string') {
    texts.push(node);
    return;
  }
  // A cifra é conteúdo, e não interface.
  if (node.props?.testID === 'chord-sheet') return;
  for (const name of ANNOUNCED) {
    const value = node.props?.[name];
    if (typeof value === 'string') texts.push(value);
  }
  node.children?.forEach((child) => collect(child, texts));
}

/** Tudo o que a tela mostra ou anuncia, a partir da árvore renderizada. */
export function screenTexts(tree: unknown): string[] {
  const texts: string[] = [];
  const roots = Array.isArray(tree) ? tree : [tree];
  roots.forEach((root) => root && collect(root as Node, texts));
  return texts;
}
