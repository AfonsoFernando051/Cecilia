import type { Messages } from './messages';

function mark(value: unknown): unknown {
  if (typeof value === 'string') return `⟦${value}⟧`;
  if (typeof value === 'function') {
    const text = value as (...args: unknown[]) => unknown;
    return (...args: unknown[]) => mark(text(...args));
  }
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, mark(item)]),
  );
}

/**
 * Pseudo-idioma para testes: marca cada texto do catálogo. Na tela renderizada com ele, o que
 * aparecer sem marca foi escrito fora do catálogo.
 */
export function pseudoMessages(messages: Messages): Messages {
  return mark(messages) as Messages;
}
