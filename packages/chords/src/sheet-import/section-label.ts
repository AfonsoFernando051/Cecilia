export interface SectionLabel {
  readonly text: string;
  readonly chorus: boolean;
  /** Texto depois do rótulo na mesma linha, como os acordes de `[Intro] G D`. */
  readonly rest: string;
}

const BRACKETED = /^\s*\[([^\]]+)\]\s*(.*)$/;
const WITH_COLON = /^\s*([^:]+):\s*(.*)$/;
/** `(intro) G D`, sem dois-pontos. */
const PARENTHESIZED = /^\s*\(([^)]+)\)\s*(.+)$/;
const MAX_LABEL_WORDS = 3;
const REPEAT = /^\(?(?:\d+x|x\d+)\)?$/i;
/** Informação da cifra, e não da música: as letras depois dela não são acordes do trecho. */
const SHEET_INFO =
  /^\s*(?:tom|tonalidade|key|t[ií]tulo|artista|autor|compositor|capo(?:traste)?|afina[cç][aã]o|tuning)\b[^:]*:/i;

/** Nomes de seção usuais em cifras, sem acento e em minúsculas. */
const SECTION_WORDS = new Set([
  'intro',
  'introd',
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
  'riff',
  'dedilhado',
  'passagem',
  'base',
  'instrumental',
]);
/** Estes se dividem em A, B e C: em "Parte A", a letra nomeia a parte. */
const LETTERED_SECTION_WORDS = new Set(['parte', 'verso', 'estrofe']);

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
  const label = text.trim().replace(/^\(([^()]*)\)$/, '$1');
  return { text: label, chorus: normalize(label).startsWith(CHORUS_WORD), rest };
}

export const isSheetInfo = (line: string): boolean => SHEET_INFO.test(line);

/** `Intro  G D`: o nome da seção e os acordes, sem nenhum sinal entre eles. */
function parseUnmarkedLabel(
  line: string,
  isChordText: (text: string) => boolean,
): SectionLabel | null {
  const first = normalize(line).trim().split(/\s+/)[0]?.replace(/\.$/, '');
  if (first === undefined || !SECTION_WORDS.has(first) || LETTERED_SECTION_WORDS.has(first)) {
    return null;
  }
  // O nome pode ter número, como em "Solo 2".
  const match = /^\s*(\S+(?:\s+\d+)?)\s+(.+)$/.exec(line);
  if (!match) return null;
  const [, label = '', rest = ''] = match;
  const words = rest.split(/\s+/).filter((word) => word !== '' && !REPEAT.test(word));
  return words.length > 1 && isChordText(rest) ? sectionLabel(label, rest) : null;
}

/**
 * Reconhece um rótulo de seção no início da linha: entre colchetes (`[Refrão]`), com
 * dois-pontos (`Refrão:`) ou, se os acordes vierem na mesma linha, entre parênteses
 * (`(intro) G D`) ou sem sinal nenhum (`Intro G D`). Com dois-pontos, só nomes usuais de
 * seção, ou o rótulo seguido de acordes, para não confundir com uma letra terminada em
 * dois-pontos.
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

  const parenthesized = PARENTHESIZED.exec(line);
  if (parenthesized) {
    const [, label = '', rest = ''] = parenthesized;
    if (hasSectionWord(label) && isChordText(rest)) return sectionLabel(label, rest);
  }

  const withColon = WITH_COLON.exec(line);
  if (!withColon) return parseUnmarkedLabel(line, isChordText);
  const [, label = '', rest = ''] = withColon;
  // Em `G D : Em C :`, os dois-pontos separam acordes.
  if (label.trim() === '' || isChordText(label)) return null;
  if (rest === '') return hasSectionWord(label) ? sectionLabel(label, rest) : null;
  return isChordText(rest) ? sectionLabel(label, rest) : null;
}
