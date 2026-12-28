import type { PublicSongsApi } from '@missa/api-client';
import { createHttpPublicSongsApi } from '@missa/api-client/http';
import { createMockPublicSongs } from '@missa/api-client/mock';
import { readApiMode } from '@missa/app-core';

/** Uma música retirada da Biblioteca sai das páginas abertas em até este tempo, em segundos. */
const FRESH_FOR = 600;
const TIMEOUT_MS = 5_000;

/** Guarda a resposta no servidor da web: um robô de busca não consulta o banco a cada página. */
const cachedFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: FRESH_FOR },
  } as RequestInit);

/**
 * Só para componentes de servidor: fala com a API pela rede interna, sem conta nem cookie
 * (ADR-053). `API_ORIGIN` é fixado no build, com o modo (`next.config.mjs`).
 */
export function publicSongs(): PublicSongsApi {
  if (readApiMode(process.env.NEXT_PUBLIC_API_MODE) === 'demo') return createMockPublicSongs();
  return createHttpPublicSongsApi({
    baseUrl: `${process.env.API_ORIGIN}/api/v1`,
    fetch: cachedFetch,
  });
}
