import { normalizeSearchText, type CatalogSong, type Viewer } from '@missa/domain';
import { requireFound } from '../../kernel/application/errors';
import type { SongRepository } from './ports';
import type { Songs, SubmissionInput } from './songs';

const SEARCHED_SONGS = 100;

/** O que a importação em lote usa do catálogo (BR87): achar repetidas e enviar. */
export class CatalogIntake {
  constructor(
    private readonly songs: SongRepository,
    private readonly submissions: Songs,
  ) {}

  /** Até o fim da transação, uma importação por vez: a seguinte enxerga a que acabou de entrar. */
  lock(): Promise<void> {
    return this.songs.lockGroups();
  }

  /** As músicas publicadas e as que esperam a moderação, com um título parecido. */
  async withTitleLike(title: string): Promise<CatalogSong[]> {
    const { items } = await this.songs.searchPublished({
      query: normalizeSearchText(title),
      limit: SEARCHED_SONGS,
      offset: 0,
    });
    const waiting = await this.songs.pendingVersions();
    const songs = await this.songs.findMany(waiting.map(({ songId }) => songId));
    return [...items, ...[...songs.values()].filter(({ status }) => status === 'pending')];
  }

  async submit(viewer: Viewer, input: SubmissionInput) {
    const song = await this.submissions.submit(viewer, input);
    const [version] = await this.songs.versionsOf(song.id);
    return { songId: song.id, versionId: requireFound(version).id };
  }
}
