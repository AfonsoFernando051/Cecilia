import {
  artistCredit,
  proposedArtistNames,
  canProposeVersion,
  mayProposeVersion,
  canViewSong,
  canViewVersion,
  checkMelody,
  checkSongLinks,
  cleanArtistNames,
  fileReport,
  findArtists,
  MAX_SONG_ARTISTS,
  normalizeSearchText,
  sortBySearchMatch,
  normalizeSongTags,
  proposedSongTags,
  SONG_GENRES,
  SONG_THEMES,
  splitVersions,
  type ArtistSummary,
  type CatalogSong,
  type MelodyRange,
  type SongVersion,
  type User,
  type Viewer,
} from '@missa/domain';
import { resolveArtists } from './artist-credit';
import { createSongGroups } from './song-groups';
import { ApiError } from '../../errors';
import type { Page, SongDetail, SongListing, SongSearchInput, SongsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

const MAX_PAGE_SIZE = 100;

const viewerOf = (user: User): Viewer => ({ userId: user.id, isModerator: user.isModerator });

function matches(song: CatalogSong, input: SongSearchInput): boolean {
  const query = normalizeSearchText(input.query);
  const text = normalizeSearchText(`${song.title} ${song.artist}`);
  return (
    song.status === 'published' &&
    (query === '' || text.includes(query)) &&
    (input.moment === undefined || song.tags.moments.includes(input.moment)) &&
    (input.season === undefined || song.tags.seasons.includes(input.season)) &&
    (input.theme === undefined || song.tags.themes.includes(input.theme)) &&
    (input.genre === undefined || song.tags.genres.includes(input.genre)) &&
    (input.artistId === undefined || song.artists.some(({ id }) => id === input.artistId))
  );
}

function listingOf(song: CatalogSong, versions: readonly SongVersion[]): SongListing {
  const latest = versions.filter((version) => version.status === 'published').at(-1);
  if (!latest) return song;
  return { ...song, current: { originalKey: latest.originalKey, revision: latest.revision } };
}

/** A mesma conferência do servidor (BR54). */
function melodyOf({ melody }: { readonly melody?: MelodyRange }): { melody?: MelodyRange } {
  const checked = checkMelody(melody?.lowest, melody?.highest);
  if (!checked.ok) throw new ApiError('validation', 'invalid-melody');
  return checked.value ? { melody: checked.value } : {};
}

export function createSongsApi(ctx: MockContext): SongsApi {
  const groups = createSongGroups(ctx);
  const findEntry = (songId: string) => ctx.db().songs.find((entry) => entry.song.id === songId);
  const publishedSongs = () => (ctx.settings().emptyCatalog ? [] : ctx.db().songs);

  /** Artistas com ao menos uma música publicada, com quantas têm. */
  const publishedArtists = (): ArtistSummary[] => {
    const found = new Map<string, ArtistSummary>();
    for (const { song } of publishedSongs()) {
      if (song.status !== 'published') continue;
      for (const artist of song.artists) {
        const known = found.get(artist.id);
        found.set(artist.id, { ...artist, songCount: (known?.songCount ?? 0) + 1 });
      }
    }
    return [...found.values()];
  };
  return {
    async search(input) {
      await ctx.simulate();
      ctx.requireUser();
      const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
      const page = Math.max(1, input.page);
      const matching = publishedSongs()
        .filter((entry) => matches(entry.song, input))
        .sort((a, b) => a.song.title.localeCompare(b.song.title, 'pt-BR'));
      // Com texto, o melhor encontro vem antes, como na API (RF06).
      const found = sortBySearchMatch(
        matching,
        (entry) => `${entry.song.title} ${entry.song.artist}`,
        input.query,
      ).map((entry) => listingOf(groups.describe(entry.song), entry.versions));
      const result: Page<SongListing> = {
        items: found.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        total: found.length,
      };
      return copy(result);
    },
    async artists(input) {
      await ctx.simulate();
      ctx.requireUser();
      const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
      const page = Math.max(1, input.page);
      const found = findArtists(publishedArtists(), input.query);
      return copy({
        items: found.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        total: found.length,
      });
    },
    async artist(artistId) {
      await ctx.simulate();
      ctx.requireUser();
      const artist = publishedArtists().find(({ id }) => id === artistId);
      if (!artist) throw new ApiError('not_found');
      return copy(artist);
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
        song: groups.describe(entry.song),
        otherVersions: entry.song.status === 'published' ? groups.otherVersions(songId) : [],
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
    async getVersion(songId, versionId) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      const version = entry?.versions.find((candidate) => candidate.id === versionId);
      // Retirada ou invisível responde como inexistente.
      if (!entry || !version || entry.song.status === 'removed') throw new ApiError('not_found');
      if (!canViewVersion(entry.song, version, viewer)) throw new ApiError('not_found');
      return copy(version);
    },
    async proposeVersion(songId, input) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      if (!entry || !canViewSong(entry.song, viewer)) throw new ApiError('not_found');
      if (!mayProposeVersion(entry.song, viewer)) throw new ApiError('forbidden');
      if (!canProposeVersion(entry.song, entry.versions, viewer)) {
        throw new ApiError('conflict', 'version-not-allowed');
      }
      if (!input.chordPro.trim() || !input.originalKey.trim()) throw new ApiError('validation');
      const links = checkSongLinks(input.links);
      if (!links.ok) throw new ApiError('validation', links.error);
      const melody = melodyOf(input);
      const artists = proposedArtistNames(entry.song.artists, input.artists);
      if (
        artists &&
        (!artists.length || artists.length > MAX_SONG_ARTISTS || artistCredit(artists).length > 200)
      )
        throw new ApiError('validation');
      const tags = input.tags ? proposedSongTags(entry.song, input.tags) : null;
      const revision = (entry.versions[entry.versions.length - 1]?.revision ?? 0) + 1;
      const version: SongVersion = {
        id: `${songId}-v${revision}`,
        songId,
        revision,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        ...melody,
        createdAt: ctx.now().toISOString(),
        status: 'pending',
        ...(links.value.youtube || links.value.spotify ? { proposedLinks: links.value } : {}),
        ...(artists ? { proposedArtists: artists } : {}),
        ...(tags ? { proposedTags: tags } : {}),
      };
      const db = ctx.db();
      db.songs = db.songs.map((e) =>
        e.song.id === songId ? { ...e, versions: [...e.versions, version] } : e,
      );
      db.versionCreators.set(version.id, viewer.userId);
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
      const links = checkSongLinks(input.links);
      if (!links.ok) throw new ApiError('validation', links.error);
      const names = cleanArtistNames(input.artists);
      const credit = artistCredit(names);
      if (names.length < 1 || names.length > MAX_SONG_ARTISTS || credit.length > 200) {
        throw new ApiError('validation');
      }
      const tags = normalizeSongTags({
        moments: [...input.moments],
        seasons: [...(input.seasons ?? [])],
        themes: SONG_THEMES.filter((theme) => input.themes?.includes(theme)),
        genres: SONG_GENRES.filter((genre) => input.genres?.includes(genre)),
      });
      const artists = resolveArtists(ctx, names);
      const id = ctx.createId('song');
      const song: CatalogSong = {
        id,
        title: input.title.trim(),
        artist: artistCredit(artists.map(({ name }) => name)),
        artists,
        status: 'pending',
        submittedBy: user.id,
        tags: { ...tags, celebrations: [] },
        links: links.value,
      };
      if (input.versionOf) groups.requirePublished(input.versionOf.songId);
      const version: SongVersion = {
        id: `${id}-v1`,
        songId: id,
        revision: 1,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        ...melodyOf(input),
        createdAt: ctx.now().toISOString(),
        status: 'pending',
      };
      ctx.db().songs.push({ song, versions: [version] });
      if (input.versionOf) groups.assign(id, input.versionOf);
      return copy(groups.describe(song));
    },
  };
}
