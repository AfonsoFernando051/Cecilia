import { seriesIdOf, type MinistryEvent } from '@missa/domain';
import type { HostedSeries } from './ports';

/** O convite vale para todas as datas do evento, enquanto ele for do ministério que convidou. */
export const hostedSeriesOf = (event: MinistryEvent): HostedSeries => ({
  seriesId: seriesIdOf(event),
  ministryId: event.ministryId,
});
