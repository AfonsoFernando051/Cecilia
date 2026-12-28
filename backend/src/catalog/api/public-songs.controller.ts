import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS } from '@missa/domain';
import { Controller, Get, Inject, Query } from '@nestjs/common';
import { z } from 'zod';
import { Public } from '../../identity';
import { PublicSongLists } from '../application/public-song-lists';

const page = z.coerce.number().int().max(10_000).default(1);

/** Uma lista por vez: sem momento nem tempo, a rota entregaria o acervo inteiro. */
const listSchema = z.union([
  z.strictObject({ moment: z.enum(LITURGICAL_MOMENTS), page }),
  z.strictObject({ season: z.enum(LITURGICAL_SEASONS), page }),
]);

/** Sem conta (RF05): só título, artista e tom das músicas publicadas. */
@Controller('public-songs')
@Public(true)
export class PublicSongsController {
  constructor(@Inject(PublicSongLists) private readonly lists: PublicSongLists) {}

  @Get()
  songs(@Query({ schema: listSchema }) { page, ...filter }: z.infer<typeof listSchema>) {
    return this.lists.songs(filter, page);
  }

  @Get('lists')
  available() {
    return this.lists.available();
  }
}
