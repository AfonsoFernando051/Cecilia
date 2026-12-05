import { LITURGICAL_MOMENTS } from '@missa/domain';
import { Controller, Get, Inject, Module, Query } from '@nestjs/common';
import { z } from 'zod';
import { CatalogModule } from '../catalog';
import { DatabaseModule } from '../database/database';
import { Suggestions } from './suggestions';

/** A data local do evento já faz parte do pedido; passa a valer quando houver calendário. */
const suggestionSchema = z.strictObject({
  date: z.iso.date(),
  moment: z.enum(LITURGICAL_MOMENTS),
});

@Controller('liturgy')
class LiturgyController {
  constructor(@Inject(Suggestions) private readonly suggestions: Suggestions) {}

  @Get('suggestions')
  suggest(@Query({ schema: suggestionSchema }) { moment }: z.infer<typeof suggestionSchema>) {
    return this.suggestions.forMoment(moment);
  }
}

@Module({
  imports: [DatabaseModule, CatalogModule],
  controllers: [LiturgyController],
  providers: [Suggestions],
})
export class LiturgyModule {}
