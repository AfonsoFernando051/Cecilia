import { cn } from '../../lib/utils';

/** Alturas possíveis dos tubos, em % da capa: quatro tubos, como o órgão da marca. */
const HEIGHTS = [38, 52, 66, 80, 94] as const;

/** Número estável a partir do id: a mesma playlist tem sempre a mesma capa. */
function seedOf(id: string): number {
  return [...id].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7);
}

/**
 * Capa da playlist: os tubos do órgão do ícone, em alturas próprias de cada playlist. É desenho;
 * o nome da playlist vem ao lado, em texto.
 */
export function PlaylistCover({ id, className }: { id: string; className?: string }) {
  const seed = seedOf(id);
  const pipes = [0, 1, 2, 3].map(
    (position) => HEIGHTS[(seed >>> (position * 3)) % HEIGHTS.length] ?? HEIGHTS[2],
  );
  return (
    <span aria-hidden className={cn('playlist-cover', className)}>
      {pipes.map((height, position) => (
        <span key={position} style={{ height: `${height}%` }} />
      ))}
    </span>
  );
}
