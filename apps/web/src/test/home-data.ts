import { partnerPix, supportPix } from '@missa/app-core';
import type { MockApiClient } from '@missa/api-client/mock';
import { ministryData } from './ministry-data';

/** O que Início, calendário, downloads e Apoiar mostram e não se traduz. */
export async function homeData(mock: MockApiClient): Promise<string[]> {
  const data = await ministryData(mock);
  return [
    ...data,
    // A saudação usa só o primeiro nome.
    'Ana',
    'Bruno',
    // De quem recebe o Pix (BR79).
    supportPix.key,
    supportPix.receiver,
    partnerPix.key,
    partnerPix.receiver,
  ];
}
