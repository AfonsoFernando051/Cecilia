import { checkSongLinks, LITURGICAL_MOMENTS, SONG_THEMES } from '@missa/domain';
import { ptBR } from '@missa/i18n';
import { z } from 'zod';

const columns = [
  'id',
  'título',
  'artista',
  'youtube',
  'spotify',
  'categorias',
  'momentos',
  'confiança',
  'motivo',
] as const;
export type Proposal = Record<(typeof columns)[number], string>;

export class BatchError extends Error {}

const spreadsheetPrefix = /^(?:['\t\r\n]|\s*[=+@-])/;

export function encodeCsv(rows: readonly Proposal[]) {
  const quote = (v: string) =>
    '"' + (spreadsheetPrefix.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"';
  return (
    [columns.join(','), ...rows.map((row) => columns.map((k) => quote(row[k])).join(','))].join(
      '\r\n',
    ) + '\r\n'
  );
}

export function decodeCsv(contents: string): Proposal[] {
  const text = contents.replace(/^\uFEFF/, '').replace(/(?:\r\n|\n)$/, '');
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|$)/gy;
  const records: string[][] = [];
  let cells: string[] = [];
  for (;;) {
    const match = field.exec(text);
    if (!match) throw new BatchError('CSV inválido: confira aspas, vírgulas e quebras de linha.');
    const value = match[1]?.replaceAll('""', '"') ?? match[2] ?? '';
    cells.push(
      value.startsWith("'") && spreadsheetPrefix.test(value.slice(1)) ? value.slice(1) : value,
    );
    if (match[3] !== ',') {
      records.push(cells);
      cells = [];
    }
    if (!match[3]) break;
  }
  if (JSON.stringify(records.shift()) !== JSON.stringify(columns))
    throw new BatchError('Cabeçalho de CSV incorreto.');
  const ids = new Set<string>();
  return records.map((values, index) => {
    if (values.length !== columns.length)
      throw new BatchError('Número de colunas incorreto na linha ' + (index + 2));
    const row = Object.fromEntries(columns.map((c, i) => [c, values[i]])) as Proposal;
    if (!z.uuid().safeParse(row.id).success || ids.has(row.id))
      throw new BatchError('ID inválido ou duplicado na linha ' + (index + 2));
    ids.add(row.id);
    return row;
  });
}

function labels<T extends string>(cell: string, keys: readonly T[], names: Record<T, string>) {
  if (!cell.trim()) return [];
  const selected = cell
    .split('|')
    .map((s) => s.trim())
    .map((s) => keys.find((k) => names[k] === s));
  if (selected.some((k) => !k) || new Set(selected).size !== selected.length)
    throw new BatchError('Categoria ou momento inválido ou duplicado.');
  return keys.filter((k) => selected.includes(k));
}

export function validate(row: Proposal) {
  if (!['alta', 'média', 'baixa'].includes(row.confiança) || !row.motivo.trim())
    throw new BatchError('Informe confiança e motivo para ' + row.id);
  const themes = labels(row.categorias, SONG_THEMES, ptBR.themes);
  const moments = labels(row.momentos, LITURGICAL_MOMENTS, ptBR.moments);
  // Resenha/Fraternidade é exclusiva (BR29): o banco recusaria a combinação depois.
  if (themes.includes('fellowship') && (themes.length > 1 || moments.length > 0))
    throw new BatchError('Resenha/Fraternidade não se combina com outra categoria: ' + row.id);
  if (
    row.confiança !== 'baixa' &&
    (!themes.length || themes.includes('mass') !== Boolean(moments.length))
  )
    throw new BatchError('Classificação incompleta ou incoerente para ' + row.id);
  const links = checkSongLinks({ youtube: row.youtube, spotify: row.spotify });
  if (!links.ok) throw new BatchError('Link inválido para ' + row.id);
  return { themes, moments, links: links.value };
}
