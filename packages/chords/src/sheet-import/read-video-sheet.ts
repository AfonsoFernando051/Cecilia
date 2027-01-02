import { convertChordSheet, type ChordSheetConversion } from './convert-chord-sheet';
import { mergeProportionalChords } from './merge-proportional-chords';
import { withoutInvisible } from '../invisible-characters';
import { parseKey } from '../key';
import { parseChordPro } from '../parser';
import { parseSeparatedChordLine } from './separated-chord-line';

export interface VideoText {
  readonly title: string;
  readonly description: string;
}

export interface VideoSheet extends ChordSheetConversion {
  /** Casa do capotraste que a descrição pede; `null` sem capotraste. */
  readonly capo: number | null;
}

/** Os canais anunciam a cifra assim, às vezes com emojis em volta. */
const SHEET_MARKER = /letra\s*(?:e|\+|\/|&)\s*cifra/i;
/** Régua, endereço ou hashtag: daqui em diante são avisos do canal. */
const CHANNEL_NOTES = /^\s*={3,}|https?:\/\/|^\s*#\p{L}/u;
const KEY = /\btom\s*:?\s*([A-G][#b]?m?)(?![\p{L}\d])/iu;
const CAPO = /\bcapo(?:traste)?\b\D{0,20}(\d{1,2})/i;
/** Linhas do cabeçalho que não são título nem autor. */
const SETTINGS = /^(?:tom\b|capo|afina)/i;
const PSALM = /^salmo\b/i;
const MELODY_CREDIT = /^melodia\s*:\s*(.+)/i;
const BETWEEN_PARENTHESES = /^\((.+)\)$/;

const isBlank = (line: string | undefined) => !line?.trim();

function readableLines(description: string): string[] {
  return withoutInvisible(description)
    .replaceAll('\u00a0', ' ')
    .replaceAll('\t', '    ')
    .split(/\r?\n/)
    .map((line) => line.trimEnd());
}

interface Credits {
  readonly title: string | null;
  readonly artist: string | null;
}

/** Título na última linha antes do autor entre parênteses; antes dele pode vir o momento. */
function readCredits(header: readonly string[]): Credits {
  const psalm = header.find((line) => PSALM.test(line));
  if (psalm) {
    const melody = header.map((line) => MELODY_CREDIT.exec(line)?.[1]).find(Boolean);
    return { title: psalm, artist: melody?.trim() ?? null };
  }
  const author = header.findIndex((line) => BETWEEN_PARENTHESES.test(line));
  const names = author === -1 ? header : header.slice(0, author);
  return {
    title: names.at(-1) ?? null,
    artist: BETWEEN_PARENTHESES.exec(header[author] ?? '')?.[1]?.trim() ?? null,
  };
}

/** Separa o cabeçalho do bloco em que está o primeiro acorde, com o rótulo ou a letra acima dele. */
function splitHeader(lines: readonly string[], firstChord: number) {
  let start = firstChord;
  while (start > 0 && !isBlank(lines[start - 1])) start--;
  const above = lines.slice(0, start).filter((line) => !isBlank(line));
  // Sem linha em branco entre o cabeçalho e os acordes, tudo antes deles é cabeçalho.
  return above.length > 0
    ? { header: above, body: lines.slice(start) }
    : { header: lines.slice(0, firstChord), body: lines.slice(firstChord) };
}

const hasLyric = (chordPro: string) =>
  parseChordPro(chordPro).sections.some(({ lines }) =>
    lines.some(
      (line) => line.kind === 'lyrics' && line.segments.some(({ lyric }) => /\p{L}/u.test(lyric)),
    ),
  );

/**
 * A cifra que um canal põe na descrição do vídeo. `null` quando não há acordes ou quando só há
 * acordes, sem letra. O texto é entrada não confiável: o resultado é para alguém conferir.
 */
export function readVideoSheet({ title, description }: VideoText): VideoSheet | null {
  const all = readableLines(description);
  const marker = all.findIndex((line) => SHEET_MARKER.test(line));
  const after = all.slice(marker + 1);
  const firstChord = after.findIndex((line) => parseSeparatedChordLine(line) !== null);
  if (firstChord === -1) return null;
  const notes = after.findIndex((line, index) => index > firstChord && CHANNEL_NOTES.test(line));
  const lines = notes === -1 ? after : after.slice(0, notes);

  const { header, body } = splitHeader(lines, firstChord);
  const sheet = convertChordSheet(mergeProportionalChords(body.join('\n')));
  if (!hasLyric(sheet.chordPro)) return null;
  // Sem o marcador, o que vem antes da cifra é a conversa do canal, não o cabeçalho dela.
  const credits =
    marker === -1
      ? { title: null, artist: null }
      : readCredits(
          header.map((line) => line.trim()).filter((line) => line && !SETTINGS.test(line)),
        );
  const text = lines.join('\n');
  return {
    ...sheet,
    key: sheet.key ?? parseKey(KEY.exec(text)?.[1] ?? ''),
    title: credits.title ?? (title.trim() || null),
    artist: credits.artist,
    capo: Number(CAPO.exec(text)?.[1] ?? 0) || null,
  };
}
