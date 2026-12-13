/** Quanto a cópia offline vale desde a última conferência online (DEM-006). */
export const OFFLINE_VALIDITY_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Até quando vale uma cópia offline entregue em `issuedAt`. */
export function offlineValidUntil(issuedAt: Date): Date {
  return new Date(issuedAt.getTime() + OFFLINE_VALIDITY_DAYS * DAY_MS);
}
