/** Trecho de texto de uma página, com a posição em que foi desenhado. */
export interface TextRun {
  readonly text: string;
  /** Página, a partir de 1. */
  readonly page: number;
  /** Início do trecho a partir da margem esquerda da página, em pontos. */
  readonly x: number;
  /** Linha de base a partir do topo da página, em pontos. */
  readonly y: number;
  readonly width: number;
  readonly fontSize: number;
}

interface TextLine {
  readonly page: number;
  readonly y: number;
  readonly runs: TextRun[];
}

/** Trechos com bases mais próximas que esta fração da fonte estão na mesma linha. */
const SAME_LINE_TOLERANCE = 0.4;
/** Distância entre linhas, em relação à usual, a partir da qual há uma estrofe nova. */
const STANZA_GAP = 1.5;

function groupLines(runs: readonly TextRun[]): TextLine[] {
  const sorted = [...runs].sort((a, b) => a.page - b.page || a.y - b.y);
  const lines: TextLine[] = [];
  for (const run of sorted) {
    const current = lines.at(-1);
    const sameLine =
      current?.page === run.page &&
      Math.abs(run.y - current.y) <= run.fontSize * SAME_LINE_TOLERANCE;
    if (sameLine) current.runs.push(run);
    else lines.push({ page: run.page, y: run.y, runs: [run] });
  }
  return lines;
}

/** Largura de um caractere monoespaçado, em fração da fonte (Courier). */
const MONOSPACED_WIDTH = 0.6;

/**
 * Largura de um caractere da letra: média dos trechos, ponderada pelos caracteres que
 * não são espaço. Assim os espaços de alinhamento da linha de acordes, mais estreitos
 * nas fontes proporcionais, não distorcem as colunas. Se o PDF não informa larguras
 * utilizáveis, estima pela fonte.
 */
function characterWidth(runs: readonly TextRun[]): number {
  let weighted = 0;
  let letters = 0;
  for (const run of runs) {
    const runLetters = run.text.replace(/\s/g, '').length;
    weighted += (run.width / run.text.length) * runLetters;
    letters += runLetters;
  }
  const measured = weighted / letters;
  if (measured > 0 && Number.isFinite(measured)) return measured;
  const fontSize = runs.reduce((sum, run) => sum + run.fontSize, 0) / runs.length;
  return fontSize > 0 && Number.isFinite(fontSize) ? fontSize * MONOSPACED_WIDTH : 1;
}

/** Parte de um trecho que é desenhada na posição estimada, sem mudar o texto. */
interface Piece {
  readonly text: string;
  readonly x: number;
  /** Separada do texto anterior por espaço ou por um vão. */
  readonly spaced: boolean;
}

/** Palavras separadas por um único espaço; dois ou mais espaços alinham partes. */
const ALIGNED_PART = /\S+(?: \S+)*/g;
/** Vão entre trechos, em fração da fonte, a partir do qual há um espaço entre eles. */
const WORD_GAP = 0.15;
/**
 * Coluna máxima de uma parte. Uma página A4 em Courier 10 pt tem cerca de 75 colunas;
 * o limite evita linhas enormes quando um PDF posiciona texto muito fora da página.
 */
const MAX_COLUMN = 120;

/** Coluna da parte: a da posição, depois do texto anterior e dentro do limite da linha. */
function columnOf(position: number, minimum: number): number {
  if (!Number.isFinite(position)) return minimum;
  return Math.min(Math.max(Math.round(position), minimum), Math.max(minimum, MAX_COLUMN));
}

function piecesOf(run: TextRun, previousEnd: number | null): Piece[] {
  const width = run.width / run.text.length;
  const apart = previousEnd !== null && run.x - previousEnd > run.fontSize * WORD_GAP;
  return [...run.text.matchAll(ALIGNED_PART)].map((match) => ({
    text: match[0],
    x: run.x + match.index * width,
    spaced: apart || match.index > 0,
  }));
}

function layoutLine(line: TextLine, origin: number, cell: number): string {
  let text = '';
  let previousEnd: number | null = null;
  for (const run of [...line.runs].sort((a, b) => a.x - b.x)) {
    for (const piece of piecesOf(run, previousEnd)) {
      // Sem vão, o trecho continua a palavra anterior (fontes com ajuste entre letras).
      const glued = text !== '' && !piece.spaced;
      const minimum = text === '' ? 0 : text.length + 1;
      const column = glued ? text.length : columnOf((piece.x - origin) / cell, minimum);
      text = text.padEnd(column) + piece.text;
    }
    previousEnd = run.x + run.width;
  }
  return text;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Distância usual entre linhas seguidas da mesma página. */
function usualSpacing(lines: readonly TextLine[]): number {
  const gaps = lines.flatMap((line, index) => {
    const previous = lines[index - 1];
    return previous?.page === line.page ? [line.y - previous.y] : [];
  });
  return median(gaps);
}

/** Margem esquerda de cada página: o trecho mais à esquerda dela. */
function pageMargins(runs: readonly TextRun[]): Map<number, number> {
  const margins = new Map<number, number>();
  for (const run of runs) margins.set(run.page, Math.min(run.x, margins.get(run.page) ?? run.x));
  return margins;
}

/**
 * Reconstrói o texto de uma cifra a partir dos trechos posicionados de um PDF. A coluna
 * de cada trecho vem da sua posição horizontal, para os acordes continuarem sobre a
 * sílaba certa da letra. Estrofes e páginas ficam separadas por uma linha em branco.
 * Nunca lança exceção: o PDF é entrada não confiável.
 */
export function layoutTextRuns(runs: readonly TextRun[]): string {
  const visible = runs.filter((run) => run.text.trim() !== '');
  const cell = characterWidth(visible);
  const margins = pageMargins(visible);
  const lines = groupLines(visible);
  const spacing = usualSpacing(lines);

  return lines
    .flatMap((line, index) => {
      const text = layoutLine(line, margins.get(line.page) ?? 0, cell);
      const previous = lines[index - 1];
      const startsBlock =
        previous !== undefined &&
        (previous.page !== line.page || line.y - previous.y > spacing * STANZA_GAP);
      return startsBlock ? ['', text] : [text];
    })
    .join('\n');
}
