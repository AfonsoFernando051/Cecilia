import type { Line, Section, Song } from '@missa/chords';
import { interfaceMessages } from '@missa/i18n';
import type { SetlistExportDocument, SetlistExportItem } from '../application/setlist-export';
import { eventSchedule, exportStatus, itemLabel, keyLine } from './setlist-file-texts';
import { printable, sheetRows } from './sheet-rows';

const t = interfaceMessages.setlistFile;

/** Colunas da cifra num slide 16:9, com a fonte monoespaçada no tamanho dos slides. */
export const SHEET_COLUMNS = 52;
const LYRIC_LINES = 6;
const SHEET_LINES = 12;

export interface SheetLine {
  readonly kind: 'chords' | 'lyrics' | 'note';
  readonly text: string;
}

/**
 * Os slides do repertório (ADR-045): a capa do evento, a abertura de cada música e, depois,
 * uma estrofe por slide. Com a cifra, cada slide traz os acordes sobre a letra e o nome da parte.
 */
export type Slide =
  | {
      readonly kind: 'cover';
      readonly status: string;
      readonly title: string;
      readonly details: readonly string[];
    }
  | {
      readonly kind: 'song';
      readonly label: string;
      readonly title: string;
      readonly details: readonly string[];
    }
  | { readonly kind: 'lyrics'; readonly lines: readonly string[] }
  | { readonly kind: 'sheet'; readonly part: string | null; readonly lines: readonly SheetLine[] };

export function planSlides({ event, content, revision, items }: SetlistExportDocument): Slide[] {
  const details = [eventSchedule(event)];
  if (event.location) details.push(event.location);
  if (event.status === 'cancelled') details.push(t.cancelled);
  details.push(t.songCount(items.length));
  const cover: Slide = {
    kind: 'cover',
    status: exportStatus(revision),
    title: event.title,
    details,
  };
  return [
    cover,
    ...items.flatMap((entry, index) => [
      opening(entry, index + 1),
      ...(entry.song ? (content === 'lyrics' ? lyricSlides : sheetSlides)(entry.song) : []),
    ]),
  ];
}

function opening(entry: SetlistExportItem, number: number): Slide {
  const key = keyLine(entry);
  return {
    kind: 'song',
    label: itemLabel(entry.item, number),
    title: entry.title ?? t.songUnavailable,
    details: entry.song ? (key ? [key] : []) : [t.unavailableSheet],
  };
}

function lyricSlides(song: Song): Slide[] {
  return song.sections.flatMap((section) =>
    stanzas(section).flatMap((stanza) => {
      const lines = stanza.flatMap((line) => {
        if (line.kind !== 'lyrics') return [];
        const text = printable(line.segments.map((segment) => segment.lyric).join('')).trim();
        return text ? [text] : [];
      });
      return evenly(
        lines.map((text) => [text]),
        LYRIC_LINES,
      ).map((group) => ({ kind: 'lyrics' as const, lines: group.flat() }));
    }),
  );
}

function sheetSlides(song: Song): Slide[] {
  return song.sections.flatMap((section) => {
    const part = section.label ?? (t.section[section.type] || null);
    return stanzas(section).flatMap((stanza) =>
      evenly(stanza.flatMap(sheetGroups), SHEET_LINES).map((group) => ({
        kind: 'sheet' as const,
        part,
        lines: group.flat(),
      })),
    );
  });
}

/** Cada acorde fica com a letra embaixo dele: o par vai junto para o mesmo slide. */
function sheetGroups(line: Line): SheetLine[][] {
  if (line.kind === 'comment') return [[{ kind: 'note', text: printable(line.text) }]];
  if (line.kind !== 'lyrics') return [];
  return sheetRows(line.segments, SHEET_COLUMNS).flatMap((row) => {
    const group: SheetLine[] = [];
    const chords = row.chords.trimEnd();
    const lyrics = row.lyrics.trimEnd();
    if (chords) group.push({ kind: 'chords', text: chords });
    if (lyrics.trim()) group.push({ kind: 'lyrics', text: lyrics });
    return group.length ? [group] : [];
  });
}

/** As estrofes da parte, separadas pelas linhas em branco. */
function stanzas({ lines }: Section): Line[][] {
  const result: Line[][] = [[]];
  for (const line of lines) {
    if (line.kind === 'empty') result.push([]);
    else result.at(-1)?.push(line);
  }
  return result.filter((stanza) => stanza.length > 0);
}

/**
 * Reparte os grupos em slides de até `limit` linhas, com tamanhos parecidos: oito linhas viram
 * dois slides de quatro, e não um de seis e outro de dois.
 */
function evenly<T>(groups: readonly T[][], limit: number): T[][][] {
  const slides: T[][][] = [];
  let remaining = groups.reduce((sum, group) => sum + group.length, 0);
  let target = 0;
  let size = 0;
  for (const group of groups) {
    if (slides.length === 0 || size + group.length > target) {
      target = Math.ceil(remaining / Math.ceil(remaining / limit));
      slides.push([]);
      size = 0;
    }
    slides.at(-1)?.push(group);
    size += group.length;
    remaining -= group.length;
  }
  return slides;
}
