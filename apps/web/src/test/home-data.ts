import type { MockApiClient } from '@missa/api-client/mock';
import { ministryData } from './ministry-data';

/** O que Início, calendário, downloads e planos mostram e não se traduz. */
export async function homeData(mock: MockApiClient): Promise<string[]> {
  const plans = await mock.client.plans.list();
  const data = await ministryData(mock);
  return [
    ...data,
    ...plans.map((plan) => plan.name),
    // A saudação usa só o primeiro nome.
    'Ana',
    'Bruno',
  ];
}
