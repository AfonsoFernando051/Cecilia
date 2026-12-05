import type { User } from '@missa/domain';
import { Controller, Get, Header, Inject, Module, Param, ParseUUIDPipe } from '@nestjs/common';
import { CatalogModule } from '../catalog';
import { DatabaseModule } from '../database/database';
import { CurrentUser } from '../identity';
import { SetlistsModule } from '../setlists';
import { OfflinePackages } from './offline-packages';

@Controller('events/:eventId/offline-manifest')
class OfflineController {
  constructor(@Inject(OfflinePackages) private readonly packages: OfflinePackages) {}

  /** Conteúdo autorizado por conta: nenhum cache intermediário pode guardá-lo. */
  @Get()
  @Header('Cache-Control', 'private, no-store')
  download(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.packages.of(user.id, eventId);
  }
}

@Module({
  imports: [DatabaseModule, SetlistsModule, CatalogModule],
  controllers: [OfflineController],
  providers: [OfflinePackages],
})
export class SyncModule {}
