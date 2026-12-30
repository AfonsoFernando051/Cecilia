import {
  computeLiturgicalDay,
  computeLiturgicalMonth,
  isWithinComputedCalendar,
  LITURGICAL_MOMENTS,
} from '@missa/domain';
import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { Suggestions } from '../application/suggestions';
import { CALENDAR_REGION } from '../application/region';

const calendarDate = z.iso.date().refine(isWithinComputedCalendar);
const calendarMonth = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .refine(isWithinComputedCalendar);

/** Sugerir não depende do calendário: fora dos anos calculados, só não filtra por tempo. */
const suggestionSchema = z.strictObject({
  date: z.iso.date(),
  moment: z.enum(LITURGICAL_MOMENTS),
});

/** O calendário é cálculo puro do domínio (ADR-023): não há o que um caso de uso orquestrar. */
@Controller('liturgy')
export class LiturgyController {
  constructor(@Inject(Suggestions) private readonly suggestions: Suggestions) {}

  @Get('days/:date')
  day(@Param('date', { schema: calendarDate }) date: string) {
    return computeLiturgicalDay(date, CALENDAR_REGION);
  }

  @Get('months/:month')
  month(@Param('month', { schema: calendarMonth }) month: string) {
    const [year, number] = month.split('-').map(Number);
    return computeLiturgicalMonth(year ?? 0, number ?? 0, CALENDAR_REGION);
  }

  @Get('suggestions')
  suggest(@Query({ schema: suggestionSchema }) { date, moment }: z.infer<typeof suggestionSchema>) {
    return this.suggestions.forMoment(moment, date);
  }
}
