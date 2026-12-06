import type { User } from '@missa/domain';
import {
  Controller,
  Get,
  Header,
  Inject,
  Module,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CatalogModule } from '../catalog';
import { DatabaseModule } from '../database/database';
import { CurrentUser } from '../identity';
import { SetlistsModule } from '../setlists';
import { OfflinePackages } from './offline-packages';

const purposeSchema = z.strictObject({ purpose: z.enum(['read', 'download']).default('read') });

@Controller('events/:eventId/offline-manifest')
class OfflineController {
  constructor(@Inject(OfflinePackages) private readonly packages: OfflinePackages) {}

  /** Conteúdo autorizado por conta: nenhum cache intermediário pode guardá-lo. */
  @Get()
  @Header('Cache-Control', 'private, no-store')
  download(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Query({ schema: purposeSchema }) { purpose }: z.infer<typeof purposeSchema>,
  ) {
    return this.packages.of(user.id, eventId, purpose);
  }
}

@Module({
  imports: [DatabaseModule, SetlistsModule, CatalogModule],
  controllers: [OfflineController],
  providers: [OfflinePackages],
})
export class SyncModule {}
