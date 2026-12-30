import { SONG_NOTE_MAX, type User } from '@missa/domain';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { SongNotes } from '../application/song-notes';

const noteSchema = z.strictObject({ text: z.string().trim().min(1).max(SONG_NOTE_MAX) });

/** Anotações particulares por música (BR71, ADR-058): toda rota é da conta autenticada. */
@Controller('me/song-notes')
export class SongNotesController {
  constructor(@Inject(SongNotes) private readonly notes: SongNotes) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentUser() user: User) {
    return this.notes.listOf(user.id);
  }

  @Put(':songId')
  @Header('Cache-Control', 'no-store')
  save(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: noteSchema }) { text }: z.infer<typeof noteSchema>,
  ) {
    return this.notes.save(user.id, songId.toLowerCase(), text);
  }

  @Delete(':songId')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('songId', ParseUUIDPipe) songId: string) {
    await this.notes.remove(user.id, songId);
  }
}
