import type { User } from '@missa/domain';
import { Controller, Get, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { AdminsOnly, CurrentUser } from '../../identity';
import { LinkFill } from '../application/link-fill';

type Status = Awaited<ReturnType<LinkFill['status']>>;

/** O pedido sem quem o fez: o andamento é de quem administra, não um perfil de pessoa. */
function present({ request, ...rest }: Status) {
  if (!request) return { ...rest, request: null };
  const { id, requestedAt, state, filled, failed, pausedUntil, completedAt } = request;
  return { ...rest, request: { id, requestedAt, state, filled, failed, pausedUntil, completedAt } };
}

/** Preenchimento dos links do YouTube e do Spotify, só para quem administra a plataforma (BR25). */
@Controller('admin/catalog/link-fill')
@UseGuards(AdminsOnly)
export class LinkFillController {
  constructor(@Inject(LinkFill) private readonly linkFill: LinkFill) {}

  @Get()
  async status() {
    return present(await this.linkFill.status());
  }

  /** `202`: o trabalho segue em rodadas, e o andamento se lê no `GET`. */
  @Post()
  @HttpCode(202)
  async request(@CurrentUser() admin: User) {
    return present(await this.linkFill.request(admin.id));
  }
}
