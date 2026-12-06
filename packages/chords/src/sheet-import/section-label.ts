export interface SectionLabel {
  readonly text: string;
  readonly chorus: boolean;
  /** Texto depois do rótulo na mesma linha, como os acordes de `[Intro] G D`. */
  readonly rest: string;
}

const BRACKETED = /^\s*\[([^\]]+)\]\s*(.*)$/;
const WITH_COLON = /^\s*([^:]+):\s*(.*)$/;
const MAX_LABEL_WORDS = 3;

/** Nomes de seção usuais em cifras, sem acento e em minúsculas. */
const SECTION_WORDS = new Set([
  'intro',
  'introducao',
  'refrao',
  'estrofe',
  'verso',
  'ponte',
  'solo',
  'final',
  'interludio',
  'coda',
  'parte',
  'pre-refrao',
]);

const CHORUS_WORD = 'refrao';

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function hasSectionWord(label: string): boolean {
  const words = normalize(label).split(/\s+/);
  return words.length <= MAX_LABEL_WORDS && words.some((word) => SECTION_WORDS.has(word));
}

function sectionLabel(text: string, rest: string): SectionLabel {
  const label = text.trim();
  return { text: label, chorus: normalize(label).startsWith(CHORUS_WORD), rest };
}

/**
 * Reconhece um rótulo de seção no início da linha: entre colchetes (`[Refrão]`) ou com
 * dois-pontos (`Refrão:`). Com dois-pontos, só nomes usuais de seção, ou o rótulo seguido
 * de acordes, para não confundir com uma letra terminada em dois-pontos.
 *
 * @param isChordText diz se o resto da linha é só de acordes.
 */
export function parseSectionLabel(
  line: string,
  isChordText: (text: string) => boolean,
): SectionLabel | null {
  const bracketed = BRACKETED.exec(line);
  if (bracketed) {
    const [, label = '', rest = ''] = bracketed;
    if (isChordText(label)) return null;
    return rest === '' || isChordText(rest) ? sectionLabel(label, rest) : null;
  }

  const withColon = WITH_COLON.exec(line);
  if (!withColon) return null;
  const [, label = '', rest = ''] = withColon;
  if (rest === '') return hasSectionWord(label) ? sectionLabel(label, rest) : null;
  return isChordText(rest) ? sectionLabel(label, rest) : null;
}
