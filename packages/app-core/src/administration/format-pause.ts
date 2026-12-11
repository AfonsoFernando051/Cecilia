/** Quando um serviço volta a ser consultado: dia, mês e hora, no fuso de quem olha. */
export function formatPausedUntil(iso: string, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    ...(timeZone ? { timeZone } : {}),
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const at = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${at('day')}/${at('month')} às ${at('hour')}:${at('minute')}`;
}
