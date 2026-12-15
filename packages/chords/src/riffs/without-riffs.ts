import type { Line, Section, Song } from '../types';
import { isBareTabStaff, isNamedTabStaff } from './tab-staff';

/**
 * Papel da linha na cifra. `staff` é a pauta com o nome da corda; `loose-staff`, a linha
 * sem acordes que só parece pauta e conta dentro de uma pauta.
 */
type Role = 'label' | 'blank' | 'staff' | 'loose-staff' | 'part' | 'chords' | 'text';

interface ReadLine {
  readonly role: Role;
  /** Rótulo de riff, dedilhado, arpejo ou tablatura. */
  readonly riffLabel: boolean;
}

/** Uma pauta tem de quatro (baixo) a seis cordas; menos que isso sem nome é só traço. */
const MIN_BARE_STAFF_LINES = 4;
const PART_MARK = /^\s*parte\s+\d+\s+de\s+\d+\s*:?\s*$/i;
/** O que a linha só de acordes admite além deles: espaços, barras, parênteses e repetições. */
const CHORD_LINE_FILLER = /^[\s|().:x\d-]*$/i;
const RIFF_LABEL = /\b(?:riffs?|dedilhados?|arpejos?|tabs?|tablaturas?)\b/;
/** Linhas que podem fazer parte do trecho tocado logo abaixo de um rótulo de riff. */
const INSTRUMENTAL: ReadonlySet<Role> = new Set([
  'blank',
  'chords',
  'part',
  'staff',
  'loose-staff',
]);

function isRiffLabel(text: string): boolean {
  const plain = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  return RIFF_LABEL.test(plain);
}

function roleOf(line: Line): Role {
  if (line.kind === 'empty') return 'blank';
  if (line.kind === 'comment') return 'label';
  const text = line.segments.map((segment) => segment.lyric).join('');
  const hasChord = line.segments.some((segment) => segment.chord !== null);
  if (isNamedTabStaff(text)) return 'staff';
  if (hasChord) return CHORD_LINE_FILLER.test(text) ? 'chords' : 'text';
  if (isBareTabStaff(text)) return 'loose-staff';
  return PART_MARK.test(text) ? 'part' : 'text';
}

const readLine = (line: Line): ReadLine => ({
  role: roleOf(line),
  riffLabel: line.kind === 'comment' && isRiffLabel(line.text),
});

const isStaffLike = (role: Role | undefined) => role === 'staff' || role === 'loose-staff';

/** Linhas seguidas de pauta, quando uma tem o nome da corda ou são ao menos quatro. */
function staffIndexes(lines: readonly ReadLine[]): number[] {
  const indexes: number[] = [];
  let run: number[] = [];
  const closeRun = () => {
    const named = run.some((index) => lines[index]?.role === 'staff');
    if (named || run.length >= MIN_BARE_STAFF_LINES) indexes.push(...run);
    run = [];
  };
  lines.forEach((line, index) => {
    if (isStaffLike(line.role)) run.push(index);
    else closeRun();
  });
  closeRun();
  return indexes;
}

/** Notas escritas como acordes logo abaixo de um rótulo de riff, até a primeira letra. */
function riffNoteIndexes(lines: readonly ReadLine[], opensWithRiff: boolean): number[] {
  const indexes: number[] = [];
  let inRiff = opensWithRiff;
  lines.forEach((line, index) => {
    if (line.role === 'label') inRiff = line.riffLabel;
    else if (!INSTRUMENTAL.has(line.role)) inRiff = false;
    else if (inRiff && (line.role === 'chords' || line.role === 'loose-staff')) indexes.push(index);
  });
  return indexes;
}

function nextFilledIndex(lines: readonly ReadLine[], from: number): number {
  let index = from + 1;
  while (lines[index]?.role === 'blank') index += 1;
  return index;
}

/** "Parte 1 de 2" que abre um trecho escondido. */
function partMarkIndexes(lines: readonly ReadLine[], hidden: ReadonlySet<number>): number[] {
  return lines.flatMap((line, index) =>
    line.role === 'part' && hidden.has(nextFilledIndex(lines, index)) ? [index] : [],
  );
}

/** Rótulo de riff cujo trecho, até a próxima letra ou rótulo, perdeu alguma linha. */
function emptiedRiffLabelIndexes(
  lines: readonly ReadLine[],
  hidden: ReadonlySet<number>,
): number[] {
  return lines.flatMap((line, index) =>
    line.riffLabel && hidden.has(nextFilledIndex(lines, index)) ? [index] : [],
  );
}

function hiddenIndexes(lines: readonly ReadLine[], opensWithRiff: boolean): ReadonlySet<number> {
  const hidden = new Set([...staffIndexes(lines), ...riffNoteIndexes(lines, opensWithRiff)]);
  partMarkIndexes(lines, hidden).forEach((index) => hidden.add(index));
  emptiedRiffLabelIndexes(lines, hidden).forEach((index) => hidden.add(index));
  return hidden;
}

/** As linhas que ficam, sem repetir a linha em branco onde algo saiu. */
function keptLines(lines: readonly Line[], hidden: ReadonlySet<number>): Line[] {
  const kept: Line[] = [];
  let removedSinceKept = false;
  lines.forEach((line, index) => {
    if (hidden.has(index)) {
      removedSinceKept = true;
      return;
    }
    const afterBlank = (kept.at(-1)?.kind ?? 'empty') === 'empty';
    if (line.kind === 'empty' && removedSinceKept && afterBlank) return;
    kept.push(line);
    removedSinceKept = false;
  });
  return kept;
}

function withoutRiffsIn(section: Section): Section[] {
  const riffSection = section.label !== undefined && isRiffLabel(section.label);
  const hidden = hiddenIndexes(section.lines.map(readLine), riffSection);
  if (hidden.size === 0) return [section];

  const lines = keptLines(section.lines, hidden);
  const emptied = lines.every((line) => line.kind === 'empty');
  // A seção com rótulo comum fica, mesmo vazia: ela marca a parte da música.
  if (emptied && (section.label === undefined || riffSection)) return [];
  return [{ ...section, lines }];
}

/**
 * A cifra sem riffs, dedilhados e tablaturas, para quem prefere ler só letra e acordes
 * (BR37). Saem a pauta da tablatura, as marcas "Parte 1 de 2" que a abrem, as notas
 * escritas como acordes logo abaixo de um rótulo de riff e esse rótulo, quando perde o
 * que vinha abaixo dele. A letra nunca sai, nem os rótulos comuns, como Intro e Solo.
 * Sem nada a esconder, devolve a mesma música.
 */
export function withoutRiffs(song: Song): Song {
  const sections = song.sections.flatMap(withoutRiffsIn);
  const unchanged =
    sections.length === song.sections.length &&
    sections.every((section, index) => section === song.sections[index]);
  return unchanged ? song : { ...song, sections };
}
