import type {
  SetlistExportContent,
  SetlistExportFile,
  SetlistExportSource,
} from '@missa/api-client';
import { localDateOf, type MinistryEvent } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { formatNumericDate } from '../events/numeric-date';

interface ExportChoice {
  readonly file: SetlistExportFile;
  readonly source: SetlistExportSource;
  readonly content: SetlistExportContent;
}

/** Em caracteres: os sistemas de arquivos aceitam 255 bytes, e um emoji ocupa quatro. */
const TITLE_MAX = 48;
const SEPARATOR = ' - ';

/** O nome do arquivo exportado: evento, dia no fuso dele, conteúdo e, se for o caso, rascunho. */
export function setlistFileName(
  event: Pick<MinistryEvent, 'title' | 'startsAt' | 'timezone'>,
  { file, source, content }: ExportChoice,
  t: Messages,
): string {
  const day = formatNumericDate(localDateOf(event.startsAt, event.timezone), t);
  const parts = [
    fileSafe(event.title) || t.setlist.title,
    day.replaceAll('/', '-'),
    content === 'lyrics' ? t.setlist.exportLyricsOnly : t.setlist.exportWithChords,
    ...(source === 'draft' ? [t.setlist.exportDraftMark] : []),
  ];
  return `${parts.join(SEPARATOR)}.${file}`;
}

/** Tira do título o que o Windows, o Android ou um endereço `file://` não aceitam. */
function fileSafe(title: string): string {
  const safe = title
    .replace(/(\d):(\d{2})(?!\d)/g, '$1h$2')
    .replace(/(\S)[\\/](?=\S)/g, '$1-')
    .split(/[\\/:*?"<>|#%\p{Cc}]+/u)
    .map(trimEdges)
    .filter(Boolean)
    .join(SEPARATOR);
  return trimEdges([...safe].slice(0, TITLE_MAX).join(''));
}

const trimEdges = (text: string) => text.replace(/^[\s.-]+|[\s.-]+$/g, '');
