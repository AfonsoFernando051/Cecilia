const BR_DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `DD/MM/AAAA` para `AAAA-MM-DD`; `null` se o texto não for uma data real. */
export function parseBrDate(text: string): string | null {
  const match = BR_DATE.exec(text);
  if (!match) return null;
  const [, day = '', month = '', year = ''] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  // `Date` "corrige" 31/02 para março; conferir o texto de volta rejeita isso.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

export function formatBrDate(iso: string): string {
  const match = ISO_DATE.exec(iso);
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

/** Mantém só os dígitos e insere separadores nas posições indicadas. */
function mask(text: string, groups: readonly number[], separator: string): string {
  const digits = text.replace(/\D/g, '');
  const parts: string[] = [];
  let start = 0;
  for (const size of groups) {
    const part = digits.slice(start, start + size);
    if (part) parts.push(part);
    start += size;
  }
  return parts.join(separator);
}

export const maskBrDate = (text: string): string => mask(text, [2, 2, 4], '/');
export const maskTime = (text: string): string => mask(text, [2, 2], ':');
