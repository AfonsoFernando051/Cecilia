import {
  canProposeVersion,
  canViewSong,
  canViewVersion,
  fileReport,
  isSongAuthor,
  splitVersions,
  type CatalogSong,
  type SongVersion,
  type User,
  type Viewer,
} from '@missa/domain';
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

const viewerOf = (user: User): Viewer => ({ userId: user.id, isModerator: user.isModerator });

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
  const findEntry = (songId: string) => ctx.db().songs.find((entry) => entry.song.id === songId);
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
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      // Conteúdo não visível responde como inexistente, sem revelar que existe.
      if (!entry || !canViewSong(entry.song, viewer)) throw new ApiError('not_found');
      const { current, proposed, rejected } = splitVersions(entry.song, entry.versions, viewer);
      const latest = current[current.length - 1];
      if (!latest) throw new ApiError('not_found');
      const detail: SongDetail = {
        song: entry.song,
        versions: current,
        latest,
        proposed,
        canPropose: canProposeVersion(entry.song, entry.versions, viewer),
        rejected,
        reportedByMe: ctx
          .db()
          .reports.some(
            (report) =>
              report.songId === songId &&
              report.reporterId === viewer.userId &&
              report.status === 'open',
          ),
      };
      return copy(detail);
    },
    async getVersion(versionId) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const found = ctx
        .db()
        .songs.filter((entry) => entry.song.status !== 'removed')
        .flatMap((entry) => entry.versions.map((version) => ({ song: entry.song, version })))
        .find(({ version }) => version.id === versionId);
      if (!found || !canViewVersion(found.song, found.version, viewer)) {
        throw new ApiError('not_found');
      }
      return copy(found.version);
    },
    async proposeVersion(songId, input) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      if (!entry || !canViewSong(entry.song, viewer)) throw new ApiError('not_found');
      if (!isSongAuthor(entry.song, viewer)) throw new ApiError('forbidden');
      if (!canProposeVersion(entry.song, entry.versions, viewer)) {
        throw new ApiError('conflict', 'version-not-allowed');
      }
      if (!input.chordPro.trim() || !input.originalKey.trim()) throw new ApiError('validation');
      const revision = (entry.versions[entry.versions.length - 1]?.revision ?? 0) + 1;
      const version: SongVersion = {
        id: `${songId}-v${revision}`,
        songId,
        revision,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        createdAt: ctx.now().toISOString(),
        status: 'pending',
      };
      const db = ctx.db();
      db.songs = db.songs.map((e) =>
        e.song.id === songId ? { ...e, versions: [...e.versions, version] } : e,
      );
      return copy(version);
    },
    async report(songId, reason) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      if (!entry || !canViewSong(entry.song, viewer)) throw new ApiError('not_found');
      const db = ctx.db();
      const result = fileReport({
        id: ctx.createId('report'),
        song: entry.song,
        reports: db.reports,
        reporterId: viewer.userId,
        reason,
        createdAt: ctx.now().toISOString(),
      });
      if (!result.ok) {
        throw new ApiError(
          result.error === 'missing-reason' ? 'validation' : 'conflict',
          result.error,
        );
      }
      db.reports.push(result.value);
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
        status: 'pending',
      };
      ctx.db().songs.push({ song, versions: [version] });
      return copy(song);
    },
  };
}
