/**
 * Gera PDFs pequenos e reais para testar a importação sem guardar binários no
 * repositório. O texto usa Courier 10 pt (6 pt por caractere) e WinAnsiEncoding:
 * acentos do português cabem num byte por caractere.
 */
const PAGE = { width: 595, height: 842 };
const FONT_SIZE = 10;
const LEADING = 12;
const LEFT = 72;
const TOP = 770;

function escapePdfText(text: string): string {
  return text.replace(/[\\()]/g, (character) => `\\${character}`);
}

function contentStream(lines: readonly string[]): string {
  const shown = lines.map((line) => `(${escapePdfText(line)}) Tj T*`).join('\n');
  return `BT\n/F1 ${FONT_SIZE} Tf\n${LEADING} TL\n${LEFT} ${TOP} Td\n${shown}\nET`;
}

/** Bytes em Latin-1, para os deslocamentos da tabela xref contarem um byte por caractere. */
function latin1(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(text, (character) => character.charCodeAt(0));
}

/** Monta o arquivo: objetos numerados a partir de 1, tabela xref e trailer. */
function assemblePdf(objects: readonly string[], trailer = ''): Uint8Array<ArrayBuffer> {
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries.join('')}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${trailer}>>\n`;
  pdf += `startxref\n${xref}\n%%EOF\n`;
  return latin1(pdf);
}

const CATALOG = '<< /Type /Catalog /Pages 2 0 R >>';
const PAGES = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
const MEDIA_BOX = `/MediaBox [0 0 ${PAGE.width} ${PAGE.height}]`;

/** Uma página com as linhas dadas, de cima para baixo, a partir da margem esquerda. */
export function buildTextPdf(lines: readonly string[]): Uint8Array<ArrayBuffer> {
  const content = contentStream(lines);
  return assemblePdf([
    CATALOG,
    PAGES,
    `<< /Type /Page /Parent 2 0 R ${MEDIA_BOX} /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>',
  ]);
}

const hexBytes = (count: number, seed: number) =>
  Array.from({ length: count }, (_, index) => ((index * 37 + seed) % 256).toString(16))
    .map((byte) => byte.padStart(2, '0'))
    .join('');

/**
 * PDF com criptografia padrão cuja senha de abertura não é vazia: os valores /O e /U não
 * conferem com a senha vazia, então o leitor pede senha antes de ler qualquer conteúdo.
 */
export function buildPasswordProtectedPdf(): Uint8Array<ArrayBuffer> {
  return assemblePdf(
    [
      CATALOG,
      PAGES,
      `<< /Type /Page /Parent 2 0 R ${MEDIA_BOX} >>`,
      `<< /Filter /Standard /V 1 /R 2 /O <${hexBytes(32, 1)}> /U <${hexBytes(32, 2)}> /P -4 >>`,
    ],
    `/Encrypt 4 0 R /ID [<${hexBytes(16, 3)}><${hexBytes(16, 3)}>] `,
  );
}
