import { LITURGICAL_MOMENTS } from '@missa/domain';
import { Controller, Get, Inject, Query } from '@nestjs/common';
import { z } from 'zod';
import { Suggestions } from '../application/suggestions';

/** A data local do evento já faz parte do pedido; passa a valer quando houver calendário. */
const suggestionSchema = z.strictObject({
  date: z.iso.date(),
  moment: z.enum(LITURGICAL_MOMENTS),
});

@Controller('liturgy')
export class LiturgyController {
  constructor(@Inject(Suggestions) private readonly suggestions: Suggestions) {}

  @Get('suggestions')
  suggest(@Query({ schema: suggestionSchema }) { moment }: z.infer<typeof suggestionSchema>) {
    return this.suggestions.forMoment(moment);
  }
}
