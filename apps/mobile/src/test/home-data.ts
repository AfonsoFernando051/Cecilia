import type { MockApiClient } from '@missa/api-client/mock';
import { ministryData } from './ministry-data';

/**
 * O que Início, calendário, downloads e planos mostram e não se traduz. O nome do plano e os
 * direitos vêm do catálogo de textos (ADR-046).
 */
export async function homeData(mock: MockApiClient): Promise<string[]> {
  const data = await ministryData(mock);
  return [
    ...data,
    // A saudação usa só o primeiro nome.
    'Ana',
    'Bruno',
  ];
}
