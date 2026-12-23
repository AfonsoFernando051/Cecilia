/** Endereço da página da música na web, sobre a origem configurada. Exige conta para abrir. */
export function songLink(origin: string, songId: string): string | null {
  if (!songId) return null;
  try {
    const base = new URL(origin);
    if (base.protocol !== 'https:' && base.protocol !== 'http:') return null;
    return `${base.origin}/songs/${encodeURIComponent(songId)}`;
  } catch {
    return null;
  }
}
