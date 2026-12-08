import { CAPABILITIES } from '@missa/domain';
import type { MembershipChange, User } from '@missa/domain';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { Invitations } from '../application/invitations';
import { Memberships } from '../application/memberships';
import { Ministries } from '../application/ministries';

const createMinistrySchema = z.strictObject({ name: z.string().trim().min(1).max(120) });
/** Uma mudança por pedido: trocar o papel ou remover o membro. */
const memberChangeSchema = z.union([
  z.strictObject({ roleId: z.uuid() }),
  z.strictObject({ status: z.literal('revoked') }),
]);
const capabilitiesSchema = z.strictObject({
  capabilities: z.array(z.enum(CAPABILITIES)).max(CAPABILITIES.length),
});
const invitationSchema = z.strictObject({ roleId: z.uuid() });
const acceptSchema = z.strictObject({ code: z.string().trim().min(1).max(200) });

@Controller('ministries')
export class MinistriesController {
  constructor(
    @Inject(Ministries) private readonly ministries: Ministries,
    @Inject(Memberships) private readonly memberships: Memberships,
    @Inject(Invitations) private readonly invitations: Invitations,
  ) {}

  @Get()
  listMine(@CurrentUser() user: User) {
    return this.ministries.listFor(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createMinistrySchema }) input: z.infer<typeof createMinistrySchema>,
  ) {
    return this.ministries.create(user.id, input.name);
  }

  @Get(':ministryId')
  detail(@CurrentUser() user: User, @Param('ministryId', ParseUUIDPipe) ministryId: string) {
    return this.memberships.detail(user.id, ministryId);
  }

  @Patch(':ministryId/members/:memberId')
  changeMember(
    @CurrentUser() user: User,
    @Param('ministryId', ParseUUIDPipe) ministryId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body({ schema: memberChangeSchema }) input: z.infer<typeof memberChangeSchema>,
  ) {
    const change: MembershipChange =
      'roleId' in input
        ? { kind: 'assign-role', memberId, roleId: input.roleId }
        : { kind: 'revoke-member', memberId };
    return this.memberships.change(user.id, ministryId, change);
  }

  @Put(':ministryId/roles/:roleId/capabilities')
  setCapabilities(
    @CurrentUser() user: User,
    @Param('ministryId', ParseUUIDPipe) ministryId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body({ schema: capabilitiesSchema }) { capabilities }: z.infer<typeof capabilitiesSchema>,
  ) {
    const change: MembershipChange = { kind: 'set-role-capabilities', roleId, capabilities };
    return this.memberships.change(user.id, ministryId, change);
  }

  @Post(':ministryId/invitations')
  invite(
    @CurrentUser() user: User,
    @Param('ministryId', ParseUUIDPipe) ministryId: string,
    @Body({ schema: invitationSchema }) { roleId }: z.infer<typeof invitationSchema>,
  ) {
    return this.invitations.issue(user.id, ministryId, roleId);
  }

  @Post(':ministryId/invitations/:invitationId/revoke')
  @HttpCode(200)
  revoke(
    @CurrentUser() user: User,
    @Param('ministryId', ParseUUIDPipe) ministryId: string,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    return this.invitations.revoke(user.id, ministryId, invitationId);
  }
}

/** Aceitar um convite não depende de já participar: o código identifica o ministério. */
@Controller('invitations')
export class InvitationsController {
  constructor(@Inject(Invitations) private readonly invitations: Invitations) {}

  @Post('accept')
  @HttpCode(200)
  accept(
    @CurrentUser() user: User,
    @Body({ schema: acceptSchema }) { code }: z.infer<typeof acceptSchema>,
  ) {
    return this.invitations.accept(user.id, code);
  }
}

/** O espaço de quem toca sozinho (ADR-028). Pedir de novo devolve o mesmo. */
@Controller('me/personal-space')
export class PersonalSpaceController {
  constructor(@Inject(Ministries) private readonly ministries: Ministries) {}

  @Put()
  open(@CurrentUser() user: User) {
    return this.ministries.openPersonalSpace(user.id);
  }
}
