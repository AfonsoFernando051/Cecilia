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
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { MomentTemplates } from '../application/moment-templates';

/** Os limites são do caso de uso; aqui só se barra um corpo desmedido. */
const content = {
  name: z.string().max(200),
  description: z.string().max(1000),
  moments: z.array(z.string().max(200)).max(200),
};
const createSchema = z.strictObject({ type: z.enum(MOMENT_TEMPLATE_TYPES), ...content });
const saveSchema = z.strictObject({ ...content, revision: z.int().min(1) });

/** Templates de momentos (BR73, ADR-059): toda rota é da conta autenticada. */
@Controller('moment-templates')
export class MomentTemplatesController {
  constructor(@Inject(MomentTemplates) private readonly templates: MomentTemplates) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.templates.list(user.id);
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
}
