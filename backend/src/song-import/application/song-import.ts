import { isSameSheet, type User, type VersionChoice } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type { ImportApproval, ImportCatalog } from './ports';

/** O que a importação lê da música; o resto do envio passa direto para o catálogo. */
export interface ImportedSong {
  readonly title: string;
  readonly artists: readonly string[];
  readonly versionOf?: VersionChoice | undefined;
}

export interface SongImportDependencies<Submission extends ImportedSong> {
  readonly catalog: ImportCatalog<Submission>;
  readonly approval: ImportApproval;
  readonly transactions: Transactions;
}

/**
 * Importa uma música do lote (BR87): confere se ela já existe, envia e, se pedido, publica. É
 * tudo ou nada, para uma nova tentativa nunca duplicar. Quem administra sem moderar só aprova
 * por aqui, e só o que acabou de enviar.
 */
export class SongImport<Submission extends ImportedSong> {
  constructor(private readonly deps: SongImportDependencies<Submission>) {}

  import(actor: User, { song, publish }: { song: Submission; publish: boolean }) {
    const { catalog, approval, transactions } = this.deps;
    return transactions.run(async () => {
      await catalog.lock();
      const repeated = (await catalog.withTitleLike(song.title)).find((known) =>
        isSameSheet(known, song),
      );
      if (repeated) {
        throw new ApplicationError(
          'conflict',
          repeated.status === 'pending' ? 'song-already-queued' : 'song-already-published',
        );
      }
      const viewer = { userId: actor.id, isModerator: actor.isModerator };
      const { songId, versionId } = await catalog.submit(viewer, song);
      if (publish) await approval.approve(actor, versionId);
      return { songId, status: publish ? ('published' as const) : ('pending' as const) };
    });
  }
}
