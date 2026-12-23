import type { Messages } from './messages';

function mark(value: unknown): unknown {
  if (typeof value === 'string') return `⟦${value}⟧`;
  if (typeof value === 'function') {
    const text = value as (...args: unknown[]) => unknown;
    return (...args: unknown[]) => mark(text(...args));
  }
  if (Array.isArray(value)) return value.map(mark);
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, mark(item)]),
  );
}

/**
 * Pseudo-idioma para testes: marca cada texto do catálogo. Na tela renderizada com ele, o que
 * aparecer sem marca foi escrito fora do catálogo.
 */
export function pseudoMessages(messages: Messages): Messages {
  // O idioma de formatação vai para o `Intl`: marcado, deixaria de ser um código válido.
  return { ...(mark(messages) as Messages), locale: messages.locale };
}

const MARKED = /⟦[^⟦⟧]*⟧/g;

/** O que sobra de um texto depois de tirar as marcas, de dentro para fora. */
function unmarked(text: string): string {
  const next = text.replace(MARKED, '');
  return next === text ? text : unmarked(next);
}

/**
 * Dos textos de uma tela renderizada no pseudo-idioma, os que não vieram do catálogo. `data` é
 * o que a tela mostra e não se traduz, como nomes e e-mails.
 */
export function textsOutsideTheCatalog(
  texts: readonly string[],
  data: readonly string[],
): string[] {
  const longestFirst = [...data].sort((a, b) => b.length - a.length);
  return texts.filter((text) => {
    const rest = longestFirst.reduce(
      // Só a palavra inteira: o nome "Ana" não cobre "Anapolis".
      (left, known) => left.replace(wholeWord(known), ''),
      unmarked(text),
    );
    return /\p{L}/u.test(rest);
  });
}

function wholeWord(known: string): RegExp {
  const literal = known.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<!\\p{L})${literal}(?!\\p{L})`, 'gu');
}
