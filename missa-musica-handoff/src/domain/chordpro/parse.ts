import { isValidChord } from "./transpose";

export interface ChordSegment {
  /** Acorde que começa nesta sílaba; null quando a sílaba não tem acorde. */
  chord: string | null;
  text: string;
}

/** Palavra indivisível: na tela, a linha só quebra entre palavras. */
export interface Word {
  segments: ChordSegment[];
}

export interface LyricLine {
  words: Word[];
  hasChords: boolean;
  /** Letra corrida, sem acordes, para leitores de tela. */
  lyrics: string;
  /** Número da linha no texto ChordPro, começando em 1. */
  sourceLine: number;
}

export type SectionKind = "verse" | "chorus" | "bridge";

export interface Section {
  kind: SectionKind;
  label: string | null;
  lines: LyricLine[];
}

export type DiagnosticSeverity = "error" | "warning";

export interface Diagnostic {
  line: number;
  severity: DiagnosticSeverity;
  message: string;
}

export interface ParsedSong {
  title: string | null;
  subtitle: string | null;
  /** Tom original declarado em {key}. */
  key: string | null;
  meta: Readonly<Record<string, string>>;
  sections: Section[];
  diagnostics: Diagnostic[];
}

const DIRECTIVE_PATTERN = /^\{\s*([A-Za-z_]+)\s*(?::\s*(.*?))?\s*\}$/;

const ALIASES: Readonly<Record<string, string>> = {
  t: "title",
  st: "subtitle",
  c: "comment",
  ci: "comment_italic",
  soc: "start_of_chorus",
  eoc: "end_of_chorus",
  sov: "start_of_verse",
  eov: "end_of_verse",
  sob: "start_of_bridge",
  eob: "end_of_bridge",
};

const METADATA: ReadonlySet<string> = new Set([
  "title",
  "subtitle",
  "artist",
  "composer",
  "lyricist",
  "copyright",
  "album",
  "year",
  "key",
  "time",
  "tempo",
  "duration",
  "capo",
]);

const SECTION_KINDS: Readonly<Record<string, SectionKind>> = { chorus: "chorus", verse: "verse", bridge: "bridge" };
const DEFAULT_LABELS: Readonly<Record<SectionKind, string | null>> = { verse: null, chorus: "Refrão", bridge: "Ponte" };

/**
 * Converte ChordPro em seções, linhas, palavras e segmentos acorde + sílaba.
 * Nunca lança erro: problemas viram `diagnostics` para o editor exibir.
 */
export function parseChordPro(source: string): ParsedSong {
  const meta: Record<string, string> = {};
  const sections: Section[] = [];
  const diagnostics: Diagnostic[] = [];

  let current: Section = { kind: "verse", label: null, lines: [] };
  let open: { kind: SectionKind; line: number } | null = null;

  const flush = (): void => {
    if (current.lines.length > 0 || current.label !== null) sections.push(current);
  };
  const begin = (kind: SectionKind, label: string | null): void => {
    flush();
    current = { kind, label, lines: [] };
  };

  const rows = source.replace(/\r\n?/g, "\n").split("\n");
  for (const [index, raw] of rows.entries()) {
    const lineNumber = index + 1;
    const line = raw.replace(/\s+$/, "");
    const trimmed = line.trim();

    if (trimmed.startsWith("#")) continue; // comentário do arquivo, não aparece na cifra

    const directive = DIRECTIVE_PATTERN.exec(trimmed);
    if (directive) {
      const written = directive[1] ?? "";
      const name = ALIASES[written.toLowerCase()] ?? written.toLowerCase();
      const value = (directive[2] ?? "").trim();

      if (METADATA.has(name)) {
        if (value) meta[name] = value;
        continue;
      }
      if (name.startsWith("start_of_")) {
        const kind = SECTION_KINDS[name.slice("start_of_".length)];
        if (!kind) {
          diagnostics.push({ line: lineNumber, severity: "warning", message: `Seção não suportada: {${written}}.` });
          continue;
        }
        if (open) {
          diagnostics.push({ line: lineNumber, severity: "warning", message: `A seção aberta na linha ${open.line} não foi fechada.` });
        }
        begin(kind, value || DEFAULT_LABELS[kind]);
        open = { kind, line: lineNumber };
        continue;
      }
      if (name.startsWith("end_of_")) {
        if (!open) diagnostics.push({ line: lineNumber, severity: "warning", message: "Fechamento de seção sem abertura." });
        open = null;
        begin("verse", null);
        continue;
      }
      if (name === "comment" || name === "comment_italic") {
        begin(open?.kind ?? "verse", value || null);
        continue;
      }
      diagnostics.push({ line: lineNumber, severity: "warning", message: `Diretiva não suportada: {${written}}.` });
      continue;
    }

    if (trimmed === "") {
      // Linha em branco separa estrofes, exceto dentro de um bloco aberto.
      if (!open && current.lines.length > 0) begin("verse", null);
      continue;
    }

    current.lines.push(parseLyricLine(line, lineNumber, diagnostics));
  }

  if (open) diagnostics.push({ line: open.line, severity: "warning", message: "Seção iniciada aqui não foi fechada." });
  flush();

  return {
    title: meta.title ?? null,
    subtitle: meta.subtitle ?? null,
    key: meta.key ?? null,
    meta,
    sections,
    diagnostics,
  };
}

interface Cell {
  ch: string;
  chord: string | null;
}

function parseLyricLine(line: string, lineNumber: number, diagnostics: Diagnostic[]): LyricLine {
  const cells: Cell[] = [];
  let pending: string | null = null;
  let i = 0;

  while (i < line.length) {
    const ch = line.charAt(i);
    if (ch === "[") {
      const end = line.indexOf("]", i + 1);
      if (end === -1) {
        diagnostics.push({ line: lineNumber, severity: "error", message: "Colchete sem fechamento." });
      } else {
        const chord = line.slice(i + 1, end).trim();
        if (chord === "") {
          diagnostics.push({ line: lineNumber, severity: "error", message: "Acorde vazio." });
        } else {
          if (!isValidChord(chord)) {
            diagnostics.push({ line: lineNumber, severity: "error", message: `Acorde não reconhecido: “${chord}”.` });
          }
          if (pending !== null) cells.push({ ch: "", chord: pending }); // dois acordes seguidos
          pending = chord;
        }
        i = end + 1;
        continue;
      }
    }
    cells.push({ ch, chord: pending });
    pending = null;
    i += 1;
  }
  if (pending !== null) cells.push({ ch: "", chord: pending }); // acorde no fim da linha

  // Uma palavra termina depois de cada espaço; o espaço fica no fim do segmento.
  const groups: Cell[][] = [];
  let group: Cell[] = [];
  for (const cell of cells) {
    group.push(cell);
    if (cell.ch === " ") {
      groups.push(group);
      group = [];
    }
  }
  if (group.length > 0) groups.push(group);

  const words: Word[] = groups.map((wordCells) => {
    const segments: ChordSegment[] = [];
    for (const cell of wordCells) {
      const last = segments[segments.length - 1];
      if (cell.chord !== null || last === undefined) segments.push({ chord: cell.chord, text: cell.ch });
      else last.text += cell.ch;
    }
    return { segments };
  });

  return {
    words,
    hasChords: cells.some((cell) => cell.chord !== null),
    lyrics: cells
      .map((cell) => cell.ch)
      .join("")
      .replace(/\s+/g, " ")
      .trim(),
    sourceLine: lineNumber,
  };
}
