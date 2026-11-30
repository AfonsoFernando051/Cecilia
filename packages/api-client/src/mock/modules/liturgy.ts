import { suggestSongs } from '@missa/domain';
import type { LiturgyApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

const SUGGESTION_LIMIT = 5;

export function createLiturgyApi(ctx: MockContext): LiturgyApi {
  const findDay = (date: string) => ctx.db().liturgy.find((d) => d.date === date) ?? null;

  return {
    async day(date) {
      await ctx.simulate();
      ctx.requireUser();
      return copy(findDay(date));
    },
    async month(year, month) {
      await ctx.simulate();
      ctx.requireUser();
      const prefix = `${year}-${String(month).padStart(2, '0')}-`;
      return copy(ctx.db().liturgy.filter((d) => d.date.startsWith(prefix)));
    },
    async suggestions({ date, moment }) {
      await ctx.simulate();
      ctx.requireUser();
      const songs = ctx.settings().emptyCatalog ? [] : ctx.db().songs.map((s) => s.song);
      const byId = new Map(songs.map((song) => [song.id, song]));
      return copy(
        suggestSongs({ moment, day: findDay(date), songs, limit: SUGGESTION_LIMIT }).flatMap(
          (s) => {
            const song = byId.get(s.songId);
            return song ? [{ song, reasons: s.reasons }] : [];
          },
        ),
      );
    },
  };
}
