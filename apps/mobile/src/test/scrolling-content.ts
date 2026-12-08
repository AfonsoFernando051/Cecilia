import { screen } from '@testing-library/react-native';

/** O que está dentro da área de rolagem da tela. */
export function scrollingContent(): string {
  const find = (node: unknown): unknown => {
    if (!node || typeof node !== 'object') return null;
    const { type, children } = node as { type?: string; children?: unknown[] };
    if (type === 'RCTScrollView') return node;
    for (const child of Array.isArray(node) ? node : (children ?? [])) {
      const found = find(child);
      if (found) return found;
    }
    return null;
  };
  const scroll = find(screen.toJSON());
  expect(scroll).toBeTruthy();
  return JSON.stringify(scroll);
}
