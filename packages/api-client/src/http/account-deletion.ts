import type { AccountDeletion } from '../ports';
import { errorFrom, expectStatus, type HttpReply, type Send } from './http';
import { parseAccountDeletion } from './responses';

/** A renovação recusada porque a conta foi excluída, e não só desconectada (ADR-022). */
export const saysAccountDeleted = (reply: HttpReply): boolean =>
  reply.status === 401 && errorFrom(reply).message === 'account_deleted';

/** O pedido em si, igual para web e aplicativo; `send` já autentica em nome da conta. */
export async function askAccountDeletion(send: Send, password?: string): Promise<AccountDeletion> {
  const reply = await send('/me/deletion', {
    method: 'POST',
    body: password ? { password } : {},
  });
  return parseAccountDeletion(expectStatus(reply, 202).body);
}
