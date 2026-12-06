import type { User } from '@missa/domain';
import { Controller, Get, Header, Inject, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { OfflinePackages } from '../application/offline-packages';

const purposeSchema = z.strictObject({ purpose: z.enum(['read', 'download']).default('read') });

@Controller('events/:eventId/offline-manifest')
export class OfflineController {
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
