import { useSelectMinistry } from '@missa/app-core';
import type { MockApiClient } from '@missa/api-client/mock';
import { useLayoutEffect, type ReactNode } from 'react';

/** O primeiro ministério de quem está na sessão, fora o espaço pessoal; nulo se não há. */
export async function firstMinistryOf(mock: MockApiClient): Promise<string | null> {
  const mine = await mock.client.ministries.listMine().catch(() => []);
  return mine.find(({ ministry }) => ministry.kind === 'group')?.ministry.id ?? null;
}

/** A tela como a vê quem já escolheu o ministério no seletor, e não quem acabou de entrar. */
export function InMinistry({ id, children }: { id: string; children: ReactNode }) {
  const select = useSelectMinistry();
  useLayoutEffect(() => select(id), [id, select]);
  return children;
}
