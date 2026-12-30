import type { SharedSetlistDto } from '@missa/api-client';
import type { CatalogContents, ContentDigest, SharedSetlists } from './ports';

export interface SharedSetlistPackagesDependencies {
  readonly shared: SharedSetlists;
  readonly catalog: CatalogContents;
  readonly digest: ContentDigest;
}

/**
 * O repertório que um link abre, pronto para ver, tocar e copiar (BR40). Leva o nome, o tipo
 * e a data do evento e quem compartilhou; nunca o local nem as pessoas. A música retirada da
 * Biblioteca sai, como na cópia offline (BR12). Não é uma cópia para guardar: não tem prazo.
 */
export class SharedSetlistPackages {
  constructor(private readonly deps: SharedSetlistPackagesDependencies) {}

  async of(code: string): Promise<SharedSetlistDto> {
    const { shared, catalog, digest } = this.deps;
    const { source, event, revision } = await shared.open(code);
    const contents = await catalog.contents(revision.items.map((item) => item.songVersionId));
    const payloads: Record<string, string> = {};
    const items = revision.items.flatMap((item) => {
      const content = contents.get(item.songVersionId);
      if (!content) return [];
      payloads[item.songVersionId] = content.chordPro;
      return [
        {
          itemKey: item.itemKey,
          songId: item.songId,
          songVersionId: item.songVersionId,
          hash: digest.sha256Hex(content.chordPro),
          songTitle: content.songTitle,
          originalKey: content.originalKey,
          ...(content.melody ? { melody: content.melody } : {}),
          eventKey: item.eventKey,
          ...(item.capo ? { capo: item.capo } : {}),
          moment: item.moment,
          momentName: item.momentName,
          links: content.links,
        },
      ];
    });
    return {
      code,
      source,
      event: {
        title: event.title,
        type: event.type,
        startsAt: event.startsAt,
        endDate: event.endDate,
        timezone: event.timezone,
      },
      revision: revision.number,
      publishedAt: revision.publishedAt,
      ...(revision.momentsType ? { momentsType: revision.momentsType } : {}),
      items,
      payloads,
    };
  }
}
