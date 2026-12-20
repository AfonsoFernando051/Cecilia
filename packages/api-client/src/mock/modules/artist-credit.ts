import { artistKey, type ArtistRef } from '@missa/domain';
import type { MockContext } from '../context';
export function resolveArtists(ctx: MockContext, names: readonly string[]) {
  /** O artista já cadastrado com esse nome, ou um novo (ADR-030). */
  const artistNamed = (name: string): ArtistRef => {
    const key = artistKey(name);
    for (const { song } of ctx.db().songs) {
      const known = song.artists.find((artist) => artistKey(artist.name) === key);
      if (known) return known;
    }
    return { id: ctx.createId('artist'), name };
  };

  return names.map(artistNamed);
}
