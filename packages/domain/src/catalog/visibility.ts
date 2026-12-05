import type { CatalogSong, Viewer } from './types';

/** Visibilidade no catálogo (BR04). No servidor, esta regra também filtra as consultas. */
export function canViewSong(song: CatalogSong, viewer: Viewer): boolean {
  if (viewer.isModerator) return true;
  if (song.status === 'published') return true;
  // Em moderação ou recusada: só quem enviou. Retirada: ninguém além de moderadores.
  const awaitsAuthor = song.status === 'pending' || song.status === 'rejected';
  return awaitsAuthor && song.submittedBy === viewer.userId;
}
