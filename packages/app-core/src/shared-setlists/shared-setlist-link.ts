import { codeFromFragment, codeLink, isShareCode } from '../sharing/code-link';

const PATH = '/shared-setlist';

export const sharedSetlistLink = (origin: string, code: string): string | null =>
  codeLink(origin, PATH, code);

export const sharedSetlistCodeFromFragment = codeFromFragment;

/** O link inteiro ou só o código, como a pessoa colar. */
export function sharedSetlistCodeFromText(text: string): string | null {
  const trimmed = text.trim();
  if (isShareCode(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.pathname === PATH ? codeFromFragment(url.hash) : null;
  } catch {
    return null;
  }
}
