const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function partsIn(date: Date, timezone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  return Object.fromEntries(
    parts.filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]),
  );
}

/** Diferença entre o relógio local do fuso e UTC, em ms, no instante dado. */
function offsetMs(date: Date, timezone: string): number {
  const p = partsIn(date, timezone);
  const localAsUtc = Date.UTC(
    p.year ?? 0,
    (p.month ?? 1) - 1,
    p.day ?? 1,
    p.hour ?? 0,
    p.minute ?? 0,
    p.second ?? 0,
  );
  return localAsUtc - Math.floor(date.getTime() / 1000) * 1000;
}

const pad = (value: number | undefined) => String(value ?? 0).padStart(2, '0');

/** Data local (AAAA-MM-DD) do evento no seu fuso; base para o calendário litúrgico (BR15). */
export function localDateOf(startsAt: string, timezone: string): string {
  const p = partsIn(new Date(startsAt), timezone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Hora local (HH:MM) do evento no seu fuso. */
export function localTimeOf(startsAt: string, timezone: string): string {
  const p = partsIn(new Date(startsAt), timezone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

const MS_PER_DAY = 86_400_000;

/**
 * Converte data e hora locais do fuso do evento para ISO UTC, como a RFC 5545: a hora que
 * acontece duas vezes, quando o horário de verão termina, é a primeira; a que não existe, quando
 * ele começa, vale com o deslocamento de antes do salto e cai logo depois dele. Só muda de dia
 * onde o salto cruza a meia-noite, como em Nuuk.
 */
export function toUtcIso(date: string, time: string, timezone: string): string | null {
  const dateMatch = DATE_PATTERN.exec(date);
  const timeMatch = TIME_PATTERN.exec(time);
  if (!dateMatch || !timeMatch) return null;
  const [, year, month, day] = dateMatch.map(Number);
  const [, hour, minute] = timeMatch.map(Number);
  const wallClock = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0);
  // Um dia antes e um depois ficam dos dois lados de qualquer mudança de horário daquela data.
  const before = offsetMs(new Date(wallClock - MS_PER_DAY), timezone);
  const after = offsetMs(new Date(wallClock + MS_PER_DAY), timezone);
  if (before === after) return new Date(wallClock - before).toISOString();
  const shows = (utc: number) => utc + offsetMs(new Date(utc), timezone) === wallClock;
  const instants = [wallClock - before, wallClock - after].filter(shows);
  const utc = instants.length > 0 ? Math.min(...instants) : wallClock - before;
  return new Date(utc).toISOString();
}
