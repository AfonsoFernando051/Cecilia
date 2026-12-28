'use client';

import { SongListFailure } from '../../features/song-lists/song-list-notices';

/** Recarrega: a lista vem do servidor, e `reset` só redesenharia o que já falhou. */
export default function ListError() {
  return <SongListFailure onRetry={() => window.location.reload()} />;
}
