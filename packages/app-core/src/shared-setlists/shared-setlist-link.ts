/** Os códigos gerados têm 32 caracteres em base64url (ADR-041). */
const CODE = /^[A-Za-z0-9_-]{16,64}$/;
const PATH = '/shared-setlist';

/** O código vai no fragmento, que o navegador não envia a servidor nenhum (como o convite). */
export function sharedSetlistLink(origin: string, code: string): string | null {
  if (!CODE.test(code)) return null;
  try {
    const base = new URL(origin);
    if (base.protocol !== 'https:' && base.protocol !== 'http:') return null;
    return `${base.origin}${PATH}#code=${code}`;
  } catch {
    return null;
  }
}

export function sharedSetlistCodeFromFragment(fragment: string): string | null {
  const values = new URLSearchParams(fragment.replace(/^#/, '')).getAll('code');
  const code = values[0];
  return values.length === 1 && code && CODE.test(code) ? code : null;
}

/** O link inteiro ou só o código, como a pessoa colar. */
export function sharedSetlistCodeFromText(text: string): string | null {
  const trimmed = text.trim();
  if (CODE.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.pathname === PATH ? sharedSetlistCodeFromFragment(url.hash) : null;
  } catch {
    return null;
  }
}
