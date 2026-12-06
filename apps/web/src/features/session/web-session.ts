/** O que a sessão da web precisa do navegador (ADR-009). */
const CSRF_COOKIE = 'mm_csrf';
const RENEWAL_LOCK = 'missa-session-renewal';

export function readCsrfToken(): string | null {
  const pair = document.cookie.split('; ').find((part) => part.startsWith(`${CSRF_COOKIE}=`));
  return pair?.slice(CSRF_COOKIE.length + 1) || null;
}

let previousInThisTab: Promise<unknown> = Promise.resolve();

function inThisTab<T>(work: () => Promise<T>): Promise<T> {
  const result = previousInThisTab.then(work);
  // A falha de uma renovação chega a quem a pediu e não trava as seguintes.
  previousInThisTab = result.catch(() => undefined);
  return result;
}

/** Web Locks coordena as abas; sem ele, ao menos uma renovação por vez nesta aba. */
export function runExclusive<T>(work: () => Promise<T>): Promise<T> {
  return 'locks' in navigator
    ? (navigator.locks.request(RENEWAL_LOCK, work) as Promise<T>)
    : inThisTab(work);
}
