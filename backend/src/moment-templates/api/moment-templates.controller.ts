import { MOMENT_TEMPLATE_TYPES, type User } from '@missa/domain';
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
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { MomentTemplates } from '../application/moment-templates';
import { TemplateSharing } from '../application/template-sharing';

/** Os limites são do caso de uso; aqui só se barra um corpo desmedido. */
const content = {
  name: z.string().max(200),
  description: z.string().max(1000),
  moments: z.array(z.string().max(200)).max(200),
};
const createSchema = z.strictObject({ type: z.enum(MOMENT_TEMPLATE_TYPES), ...content });
const listSchema = z.strictObject({ scope: z.enum(['own', 'public']).default('own') });
const saveSchema = z.strictObject({ ...content, revision: z.int().min(1) });

/** Templates de momentos (BR73, BR78, ADR-059): da conta autenticada, e os aprovados para todos. */
@Controller('moment-templates')
export class MomentTemplatesController {
  constructor(
    @Inject(MomentTemplates) private readonly templates: MomentTemplates,
    @Inject(TemplateSharing) private readonly sharing: TemplateSharing,
  ) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query({ schema: listSchema }) { scope }: z.infer<typeof listSchema>,
  ) {
    return scope === 'public' ? this.sharing.listPublic() : this.templates.list(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createSchema }) input: z.infer<typeof createSchema>,
  ) {
    return this.templates.create(user.id, input);
  }

  @Put(':templateId')
  save(
    @CurrentUser() user: User,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @Body({ schema: saveSchema }) input: z.infer<typeof saveSchema>,
  ) {
    return this.templates.save(user.id, templateId, input);
  }

  @Delete(':templateId')
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Param('templateId', ParseUUIDPipe) templateId: string) {
    await this.templates.remove(user.id, templateId);
  }

  @Post(':templateId/submission')
  @HttpCode(204)
  async submit(@CurrentUser() user: User, @Param('templateId', ParseUUIDPipe) templateId: string) {
    await this.sharing.submit(user.id, templateId);
  }

  @Delete(':templateId/submission')
  @HttpCode(204)
  async cancel(@CurrentUser() user: User, @Param('templateId', ParseUUIDPipe) templateId: string) {
    await this.sharing.cancel(user.id, templateId);
  }

  @Delete(':templateId/publication')
  @HttpCode(204)
  async stop(@CurrentUser() user: User, @Param('templateId', ParseUUIDPipe) templateId: string) {
    await this.sharing.stop(user.id, templateId);
  }
}
