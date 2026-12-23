import type { Messages } from '@missa/i18n';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** O texto tem a forma de uma data AAAA-MM-DD. */
export const isIsoDate = (text: string): boolean => ISO_DATE.test(text);

/** `AAAA-MM-DD` no formato numérico do idioma; vazio se o texto não for uma data. */
export function formatNumericDate(iso: string, t: Messages): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (!isIsoDate(iso) || Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(t.locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
