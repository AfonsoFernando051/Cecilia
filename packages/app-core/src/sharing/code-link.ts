/** Os códigos gerados têm 32 caracteres em base64url. */
const CODE = /^[A-Za-z0-9_-]{16,64}$/;

export const isShareCode = (text: string): boolean => CODE.test(text);

/** O código vai no fragmento, que o navegador não envia a servidor nenhum. */
export function codeLink(origin: string, path: string, code: string): string | null {
  if (!isShareCode(code)) return null;
  try {
    const base = new URL(origin);
    if (base.protocol !== 'https:' && base.protocol !== 'http:') return null;
    return `${base.origin}${path}#code=${code}`;
  } catch {
    return null;
  }
}

export function codeFromFragment(fragment: string): string | null {
  const values = new URLSearchParams(fragment.replace(/^#/, '')).getAll('code');
  const code = values[0];
  return values.length === 1 && code && isShareCode(code) ? code : null;
}
