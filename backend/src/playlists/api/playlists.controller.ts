import type { User } from '@missa/domain';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { Playlists } from '../application/playlists';

/** O limite de 200 músicas é do caso de uso; aqui só se barra um corpo desmedido. */
const MAX_BODY_SONGS = 1000;

const createSchema = z.strictObject({ name: z.string().max(200) });
const saveSchema = z.strictObject({
  name: z.string().max(200),
  songIds: z.array(z.uuid()).max(MAX_BODY_SONGS),
  revision: z.int().min(1),
});
const addSongSchema = z.strictObject({
  songId: z.uuid().transform((id) => id.toLowerCase()),
  arrangement: z.strictObject({ key: z.string().max(3), capo: z.int() }).optional(),
  revision: z.int().positive().optional(),
});

/** Playlists pessoais (BR33, ADR-037): toda rota é da conta autenticada. */
@Controller('playlists')
export class PlaylistsController {
  constructor(@Inject(Playlists) private readonly playlists: Playlists) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.playlists.list(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createSchema }) input: z.infer<typeof createSchema>,
  ) {
    return this.playlists.create(user.id, input.name);
  }

  @Get(':playlistId')
  get(@CurrentUser() user: User, @Param('playlistId', ParseUUIDPipe) playlistId: string) {
    return this.playlists.get(user.id, playlistId);
  }

  @Put(':playlistId')
  save(
    @CurrentUser() user: User,
    @Param('playlistId', ParseUUIDPipe) playlistId: string,
    @Body({ schema: saveSchema }) input: z.infer<typeof saveSchema>,
  ) {
    return this.playlists.save(user.id, playlistId, input);
  }

  @Post(':playlistId/songs')
  @HttpCode(200)
  addSong(
    @CurrentUser() user: User,
    @Param('playlistId', ParseUUIDPipe) playlistId: string,
    @Body({ schema: addSongSchema })
    { songId, arrangement, revision }: z.infer<typeof addSongSchema>,
  ) {
    return this.playlists.addSong(user.id, playlistId, songId, arrangement, revision);
  }

  @Delete(':playlistId')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('playlistId', ParseUUIDPipe) playlistId: string) {
    await this.playlists.remove(user.id, playlistId);
  }
}
