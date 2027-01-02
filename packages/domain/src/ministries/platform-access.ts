import type { User } from './types';

/** Importar músicas em lote é de quem modera ou administra a plataforma (BR87). */
export const canImportSongs = (user: Pick<User, 'isModerator' | 'isAdmin'>): boolean =>
  user.isModerator || user.isAdmin;
