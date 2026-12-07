const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `AAAA-MM-DD` para `DD/MM/AAAA`; vazio se o texto não for uma data. */
export function formatBrDate(iso: string): string {
  const match = ISO_DATE.exec(iso);
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}
