import { isApiError, type ApiClient, type OfflinePackageDto } from '@missa/api-client';
import type { OfflineKind } from '@missa/sync';
import { isAccessRevoked } from './access-revoked';

/** O que se pede ao servidor para baixar ou conferir uma cópia. */
export type CopySource = Pick<ApiClient, 'offline'> & {
  readonly playlists: Pick<ApiClient['playlists'], 'offlinePackage' | 'list'>;
};

/** O pacote do repertório publicado de um evento ou o de uma playlist (ADR-037). */
export const fetchPackage = (
  source: CopySource,
  kind: OfflineKind,
  id: string,
): Promise<OfflinePackageDto> =>
  kind === 'playlist' ? source.playlists.offlinePackage(id) : source.offline.manifest(id);

/**
 * O servidor tirou o direito de guardar esta cópia (BR12). No evento, só o 403 prova isso. A
 * playlist excluída responde 404, que sozinho também é o que uma rota fora do ar responde: só
 * vale como exclusão se a lista das playlists da conta, lida agora, não a traz mais. Sem
 * conseguir ler a lista, a cópia fica (ADR-004).
 */
export async function removedByServer(
  source: CopySource,
  kind: OfflineKind,
  id: string,
  error: unknown,
): Promise<boolean> {
  if (kind === 'event') return isAccessRevoked(error);
  if (!isApiError(error) || error.kind !== 'not_found') return false;
  try {
    return !(await source.playlists.list()).some((playlist) => playlist.id === id);
  } catch {
    return false;
  }
}
