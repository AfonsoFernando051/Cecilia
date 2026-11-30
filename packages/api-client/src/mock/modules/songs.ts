import { canViewSong, type CatalogSong, type SongVersion } from '@missa/domain';
import { ApiError } from '../../errors';
import type { Page, SongDetail, SongSearchInput, SongsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

/** Busca sem diferenciar maiúsculas e acentos, como a busca do servidor. */
export const normalizeText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

const MAX_PAGE_SIZE = 100;

function matches(song: CatalogSong, input: SongSearchInput): boolean {
  const query = normalizeText(input.query);
  const text = normalizeText(`${song.title} ${song.artist}`);
  return (
    song.status === 'published' &&
    (query === '' || text.includes(query)) &&
    (input.moment === undefined || song.tags.moments.includes(input.moment)) &&
    (input.season === undefined || song.tags.seasons.includes(input.season))
  );
}

export function createSongsApi(ctx: MockContext): SongsApi {
  const publishedSongs = () => (ctx.settings().emptyCatalog ? [] : ctx.db().songs);

  return {
    async search(input) {
      await ctx.simulate();
      ctx.requireUser();
      const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
      const page = Math.max(1, input.page);
      const found = publishedSongs()
        .map((entry) => entry.song)
        .filter((song) => matches(song, input))
        .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
      const result: Page<CatalogSong> = {
        items: found.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        total: found.length,
      };
      return copy(result);
    },
    async get(songId) {
      await ctx.simulate();
      const user = ctx.requireUser();
      const entry = ctx.db().songs.find((s) => s.song.id === songId);
      // Conteúdo não visível responde como inexistente, sem revelar que existe.
      if (!entry || !canViewSong(entry.song, { userId: user.id, isModerator: user.isModerator })) {
        throw new ApiError('not_found');
      }
      const latest = entry.versions[entry.versions.length - 1];
      if (!latest) throw new ApiError('not_found');
      const detail: SongDetail = { song: entry.song, versions: entry.versions, latest };
      return copy(detail);
    },
    async getVersion(versionId) {
      await ctx.simulate();
      ctx.requireUser();
      const version = ctx
        .db()
        .songs.flatMap((s) => (s.song.status === 'removed' ? [] : s.versions))
        .find((v) => v.id === versionId);
      if (!version) throw new ApiError('not_found');
      return copy(version);
    },
    async submit(input) {
      await ctx.simulate();
      const user = ctx.requireUser();
      if (!input.title.trim() || !input.chordPro.trim()) throw new ApiError('validation');
      const id = ctx.createId('song');
      const song: CatalogSong = {
        id,
        title: input.title.trim(),
        artist: input.artist.trim(),
        status: 'pending',
        submittedBy: user.id,
        tags: { moments: [...input.moments], seasons: [], celebrations: [] },
      };
      const version: SongVersion = {
        id: `${id}-v1`,
        songId: id,
        revision: 1,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        createdAt: ctx.now().toISOString(),
      };
      ctx.db().songs.push({ song, versions: [version] });
      return copy(song);
    },
  };
}
