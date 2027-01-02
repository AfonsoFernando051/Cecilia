import { canImportSongs, isSameSheet, reviewVersion, youtubeVideoId } from '@missa/domain';
import { ApiError } from '../../errors';
import type { SongImportsApi, SongsApi } from '../../ports';
import type { MockContext } from '../context';

/** Cifra fictícia, escrita como os canais escrevem: acordes alinhados a olho sobre a letra. */
const FICTITIOUS_DESCRIPTION = [
  'Vídeo fictício do modo demonstração.',
  '',
  'LETRA E CIFRA',
  '',
  'Canção do Vídeo Fictício',
  '(Autor Exemplo)',
  '',
  '[Refrão]',
  'G                        D7',
  'Luz que brilha no caminho',
  'C               D7     G',
  'Paz que chega de manhã',
  '',
  '==========',
].join('\n');

/** A mesma regra do servidor: quem modera ou administra, e sem repetir música (BR87). */
export function createSongImportsApi(ctx: MockContext, songs: SongsApi): SongImportsApi {
  const requireImporter = async () => {
    await ctx.simulate();
    const user = ctx.requireUser();
    if (!canImportSongs(user)) throw new ApiError('forbidden');
    return user;
  };

  return {
    async import({ song, publish }) {
      const user = await requireImporter();
      const repeated = ctx
        .db()
        .songs.find(
          ({ song: known }) =>
            ['published', 'pending'].includes(known.status) && isSameSheet(known, song),
        );
      if (repeated) {
        throw new ApiError(
          'conflict',
          repeated.song.status === 'pending' ? 'song-already-queued' : 'song-already-published',
        );
      }
      const { id } = await songs.submit(song);
      if (!publish) return { songId: id, status: 'pending' };
      const db = ctx.db();
      db.songs = db.songs.map((entry) => {
        const [version] = entry.versions;
        if (entry.song.id !== id || !version) return entry;
        const reviewed = reviewVersion(entry, version.id, { kind: 'approve' });
        if (!reviewed.ok) throw new ApiError('conflict', reviewed.error);
        db.audit.unshift({
          id: ctx.createId('audit'),
          at: ctx.now().toISOString(),
          actorName: user.displayName,
          action: 'version-approved',
          songId: id,
          songTitle: entry.song.title,
          note: 'Versão aprovada.',
          versionId: version.id,
        });
        return reviewed.value;
      });
      return { songId: id, status: 'published' };
    },
    async videoText(url) {
      await requireImporter();
      if (!youtubeVideoId(url)) throw new ApiError('validation', 'invalid-youtube-link');
      return {
        title: 'Canção do Vídeo Fictício | Canal Exemplo',
        channelTitle: 'Canal Exemplo (fictício)',
        description: FICTITIOUS_DESCRIPTION,
      };
    },
  };
}
