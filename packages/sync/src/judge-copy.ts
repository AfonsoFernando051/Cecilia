import type { ManifestItem, OfflineManifest } from './manifest';

/**
 * O que a cópia do aparelho é diante do que o servidor entrega hoje (RF22, BR12):
 * - `current`: mesma revisão e mesmas músicas; só a validade pode ser renovada;
 * - `superseded`: o servidor tem revisão mais nova, ou entrega mais do que a cópia guardou;
 * - `withdrawn`: o servidor deixou de entregar algo que a cópia tem (música retirada ou sem
 *   autorização offline), e esse conteúdo não pode ficar no aparelho;
 * - `ahead`: a cópia é mais nova que o servidor (por exemplo, após restaurar um backup); não
 *   se volta atrás.
 */
export type CopyVerdict = 'current' | 'superseded' | 'withdrawn' | 'ahead';

/** Identifica um item pelo conteúdo que ele entrega: a mesma versão com outro hash é outro. */
const contentOf = (item: ManifestItem) =>
  `${item.itemKey}\u0000${item.songVersionId}\u0000${item.hash}`;

const contentsOf = (manifest: OfflineManifest) => new Set(manifest.items.map(contentOf));

const isSubsetOf = (part: ReadonlySet<string>, whole: ReadonlySet<string>) =>
  [...part].every((entry) => whole.has(entry));

export function judgeCopy(copy: OfflineManifest, server: OfflineManifest): CopyVerdict {
  // Uma revisão nova troca a cópia inteira, e com ela o que havia de retirado.
  if (server.revision > copy.revision) return 'superseded';
  if (server.revision < copy.revision) return 'ahead';

  const kept = contentsOf(copy);
  const offered = contentsOf(server);
  if (!isSubsetOf(kept, offered)) return 'withdrawn';
  return isSubsetOf(offered, kept) ? 'current' : 'superseded';
}
