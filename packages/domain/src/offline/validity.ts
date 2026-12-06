/** Quanto a cópia offline vale desde a última autorização online (DEM-006). */
export const OFFLINE_VALIDITY_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** O último instante do dia (AAAA-MM-DD), em UTC: a autorização vale até o fim desse dia. */
const endOfDay = (day: string) => new Date(`${day}T23:59:59.999Z`);

/**
 * Até quando vale uma cópia offline entregue em `issuedAt`: 7 dias, limitados ao menor prazo
 * entre as autorizações das músicas copiadas (`null` é autorização sem prazo).
 */
export function offlineValidUntil(issuedAt: Date, grantExpiries: readonly (string | null)[]): Date {
  const limits = grantExpiries.flatMap((expiresOn) =>
    expiresOn === null ? [] : [endOfDay(expiresOn)],
  );
  const standard = new Date(issuedAt.getTime() + OFFLINE_VALIDITY_DAYS * DAY_MS);
  return new Date(Math.min(standard.getTime(), ...limits.map((limit) => limit.getTime())));
}
