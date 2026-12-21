/**
 * O tour do Início visto, por conta e neste navegador: num navegador compartilhado, a conta nova
 * também o vê. Antes era um só por navegador; essa marca passa para a primeira conta que abrir o
 * Início e deixa de existir.
 */
const LEGACY_KEY = '@app:onboarding:home:v1';
const keyOf = (accountId: string) => `${LEGACY_KEY}:${accountId}`;
const seenInMemory = new Set<string>();

export function shouldShowHomeTour(accountId: string) {
  try {
    if (seenInMemory.has(accountId) || localStorage.getItem(keyOf(accountId)) === 'seen') {
      return false;
    }
    if (localStorage.getItem(LEGACY_KEY) === 'seen') {
      localStorage.removeItem(LEGACY_KEY);
      localStorage.setItem(keyOf(accountId), 'seen');
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function markHomeTourSeen(accountId: string) {
  try {
    localStorage.setItem(keyOf(accountId), 'seen');
  } catch {
    seenInMemory.add(accountId);
  }
}
