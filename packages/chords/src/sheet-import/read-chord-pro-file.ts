import { parseChord } from '../chord';
import { withoutInvisible } from '../invisible-characters';
import { parseKey } from '../key';
import { convertChordSheet, type ChordSheetConversion } from './convert-chord-sheet';

export interface ChordProFile extends ChordSheetConversion {
  /** Casa do capotraste que o arquivo pede; `null` sem capotraste. */
  readonly capo: number | null;
  /** Músicas do arquivo; um cancioneiro tem várias, e só a primeira é lida. */
  readonly songCount: number;
}

interface Directive {
  readonly name: string;
  readonly value: string;
}

/** Nomes curtos e longos da mesma diretiva; as que não estão aqui não têm uso no app. */
const NAMES: Readonly<Record<string, string>> = {
  t: 'title',
  title: 'title',
  st: 'subtitle',
  subtitle: 'subtitle',
  artist: 'artist',
  key: 'key',
  capo: 'capo',
  copyright: 'copyright',
  c: 'comment',
  comment: 'comment',
  ci: 'comment',
  comment_italic: 'comment',
  cb: 'comment',
  comment_box: 'comment',
  highlight: 'comment',
  chorus: 'chorus',
  soc: 'start_of_chorus',
  start_of_chorus: 'start_of_chorus',
  eoc: 'end_of_chorus',
  end_of_chorus: 'end_of_chorus',
  sov: 'start_of_verse',
  start_of_verse: 'start_of_verse',
  eov: 'end_of_verse',
  end_of_verse: 'end_of_verse',
  sob: 'start_of_bridge',
  start_of_bridge: 'start_of_bridge',
  eob: 'end_of_bridge',
  end_of_bridge: 'end_of_bridge',
  sot: 'start_of_tab',
  start_of_tab: 'start_of_tab',
  sog: 'start_of_grid',
  start_of_grid: 'start_of_grid',
};

const DIRECTIVE = /^\s*\{\s*([^:{}\s]+)\s*(?::\s*|\s+)?([^{}]*)\}\s*$/;
const NEW_SONG = /^\s*\{\s*(?:new_song|ns)\s*(?::[^}]*)?\}\s*$/i;
/** Partitura em outra linguagem: não é texto para ler. */
const NOTATION_START = /^\s*\{\s*start_of_(abc|ly|svg|textblock)\b/i;
const LABEL_ATTRIBUTE = /^label\s*=\s*["']([^"']*)["']/i;
const INLINE_CHORD = /\[([^[\]]+)\]/g;

function readDirective(line: string): Directive | null {
  const match = DIRECTIVE.exec(line);
  if (!match) return null;
  const name = (match[1] ?? '').toLowerCase();
  const value = (match[2] ?? '').trim();
  if (name !== 'meta') return { name: NAMES[name] ?? 'unknown', value };
  // `{meta: key Bm}` é outro jeito de escrever `{key: Bm}`.
  const [field = '', ...rest] = value.split(/\s+/);
  return { name: NAMES[field.toLowerCase()] ?? 'unknown', value: rest.join(' ') };
}

const isChordProLine = (line: string) =>
  readDirective(line) !== null ||
  [...line.matchAll(INLINE_CHORD)].some(([, chord]) => parseChord(chord ?? '') !== null);

/** As músicas do arquivo, sem os trechos em branco antes de `{new_song}`. */
function splitSongs(lines: readonly string[]): string[][] {
  const songs: string[][] = [[]];
  for (const line of lines) {
    if (NEW_SONG.test(line)) songs.push([]);
    else songs.at(-1)?.push(line);
  }
  return songs.filter((song) => song.some((line) => line.trim() !== ''));
}

function withoutNotation(lines: readonly string[]): string[] {
  let until: RegExp | null = null;
  return lines.filter((line) => {
    if (until) {
      if (until.test(line)) until = null;
      return false;
    }
    const kind = NOTATION_START.exec(line)?.[1];
    if (kind) until = new RegExp(`^\\s*\\{\\s*end_of_${kind}\\b`, 'i');
    return !kind;
  });
}

const write = (name: string, value: string) => (value ? `{${name}: ${value}}` : `{${name}}`);

/** A diretiva como o app a lê; `null` quando só arruma a página ou não tem uso aqui. */
function translate({ name, value }: Directive): string | null {
  const label = LABEL_ATTRIBUTE.exec(value)?.[1] ?? value;
  switch (name) {
    case 'comment':
    case 'subtitle':
      return value ? write(name, value) : null;
    case 'copyright':
      return value ? write('comment', `© ${value}`) : null;
    case 'chorus':
      // O refrão se repete aqui: no cancioneiro, basta dizer onde.
      return write('comment', label || 'Refrão');
    case 'start_of_tab':
    case 'start_of_grid':
      return label ? write('comment', label) : null;
    case 'start_of_chorus':
    case 'start_of_verse':
    case 'start_of_bridge':
    case 'end_of_chorus':
    case 'end_of_verse':
    case 'end_of_bridge':
      return write(name, label);
    default:
      return null;
  }
}

function readSong(lines: readonly string[]): Omit<ChordProFile, 'songCount'> {
  const directives = lines.map(readDirective);
  const valueOf = (name: string) =>
    directives.find((directive) => directive?.name === name && directive.value)?.value ?? null;
  const artist = valueOf('artist');
  // Nos arquivos antigos, sem `{artist}`, é o subtítulo que traz o autor.
  const subtitleIsArtist = artist === null;
  const sheet = lines.flatMap((line, index) => {
    const directive = directives[index];
    if (!directive) return line.trimStart().startsWith('#') ? [] : [line.trimEnd()];
    if (directive.name === 'subtitle' && subtitleIsArtist) return [];
    return translate(directive) ?? [];
  });
  const chordPro = sheet
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\s+$/g, '');
  const capo = Number(valueOf('capo'));
  return {
    chordPro,
    key: parseKey(valueOf('key') ?? ''),
    title: valueOf('title'),
    artist: artist ?? valueOf('subtitle'),
    chordCount: [...chordPro.matchAll(INLINE_CHORD)].filter(
      ([, chord]) => parseChord(chord ?? '') !== null,
    ).length,
    capo: Number.isInteger(capo) && capo > 0 ? capo : null,
  };
}

/**
 * A cifra de um arquivo de texto. Em ChordPro, título, artista e tom saem dela, porque o editor
 * tem campos para eles, e as diretivas que o app não lê viram comentário ou saem. Um texto com os
 * acordes na linha de cima da letra é convertido como o de um PDF.
 */
export function readChordProFile(text: string): ChordProFile {
  const lines = withoutInvisible(text).split(/\r\n?|\n/);
  if (!lines.some(isChordProLine)) {
    return { ...convertChordSheet(lines.join('\n')), capo: null, songCount: 1 };
  }
  const songs = splitSongs(lines);
  return { ...readSong(withoutNotation(songs[0] ?? [])), songCount: Math.max(songs.length, 1) };
}
