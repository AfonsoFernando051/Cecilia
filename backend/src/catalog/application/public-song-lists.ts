import type {
  Page,
  PublicSong,
  PublicSongFilter,
  PublicSongLists as AvailableLists,
} from '@missa/api-client';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS } from '@missa/domain';
import type { PublicSongRepository } from './ports';

const PAGE_SIZE = 100;

/** As listas abertas, sem conta, por momento da missa e tempo litúrgico (RF05, ADR-053). */
export class PublicSongLists {
  constructor(private readonly repository: PublicSongRepository) {}

  async available(): Promise<AvailableLists> {
    const tagged = await this.repository.publicTags();
    return {
      moments: LITURGICAL_MOMENTS.filter((moment) => tagged.moments.includes(moment)),
      seasons: LITURGICAL_SEASONS.filter((season) => tagged.seasons.includes(season)),
    };
  }

  async songs(filter: PublicSongFilter, requestedPage: number): Promise<Page<PublicSong>> {
    const page = Math.max(1, requestedPage);
    const found = await this.repository.publicList({
      filter,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    });
    return { ...found, page, pageSize: PAGE_SIZE };
  }
}
