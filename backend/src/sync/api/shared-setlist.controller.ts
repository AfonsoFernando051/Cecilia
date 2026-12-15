import type { User } from '@missa/domain';
import { Controller, Get, Header, Inject, NotFoundException, Param } from '@nestjs/common';
import { CurrentUser } from '../../identity';
import { SharedSetlistPackages } from '../application/shared-setlist-packages';

/** Os códigos gerados têm 32 caracteres em base64url; outro formato nem chega ao banco. */
const SHARE_CODE = /^[A-Za-z0-9_-]{16,64}$/;

/** O repertório que um link abre, para qualquer conta com sessão (BR39, ADR-040). */
@Controller('shared-setlists')
export class SharedSetlistController {
  constructor(@Inject(SharedSetlistPackages) private readonly packages: SharedSetlistPackages) {}

  @Get(':code')
  @Header('Cache-Control', 'private, no-store')
  open(@CurrentUser() _user: User, @Param('code') code: string) {
    if (!SHARE_CODE.test(code)) throw new NotFoundException('share-not-found');
    return this.packages.of(code);
  }
}
