import type { MediaProvider } from '@missa/domain';
import type { LinkGapRepository } from './ports';

/** As músicas publicadas sem o link de um serviço, para o preenchimento pedido pela administração. */
export class LinkGaps {
  constructor(private readonly songs: LinkGapRepository) {}

  page(provider: MediaProvider, afterId: string | null, limit: number) {
    return this.songs.missingLink(provider, afterId, limit);
  }

  ids(provider: MediaProvider) {
    return this.songs.missingLinkIds(provider);
  }
}
