import type { User } from '@missa/domain';
import { Controller, Get, Header, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser } from '../../identity';
import { PlaylistOfflinePackages } from '../application/playlist-offline-packages';

@Controller('playlists/:playlistId/offline-manifest')
export class PlaylistOfflineController {
  constructor(
    @Inject(PlaylistOfflinePackages) private readonly packages: PlaylistOfflinePackages,
  ) {}

  /** Conteúdo da conta: nenhum cache intermediário pode guardá-lo. */
  @Get()
  @Header('Cache-Control', 'private, no-store')
  download(@CurrentUser() user: User, @Param('playlistId', ParseUUIDPipe) playlistId: string) {
    return this.packages.of(user.id, playlistId);
  }
}
