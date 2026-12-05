/**
 * As fixtures foram escritas para a semana que começa na segunda-feira, 30/11/2026. Para a
 * demonstração não envelhecer, eventos e convites avançam em semanas inteiras até a
 * próxima segunda-feira, preservando dia da semana e horário. O calendário litúrgico
 * fictício não é deslocado: mostrar um tempo litúrgico fora de época confundiria.
 */
const FIXTURE_WEEK = Date.UTC(2026, 10, 30);
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_DAYS = 7;

export function demoShift(now: Date): (iso: string) => string {
  const elapsedDays = Math.floor((now.getTime() - FIXTURE_WEEK) / DAY_MS);
  const shift = Math.ceil(elapsedDays / WEEK_DAYS) * WEEK_DAYS * DAY_MS;
  return (iso) => new Date(Date.parse(iso) + shift).toISOString();
}
