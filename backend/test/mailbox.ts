import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, vi } from 'vitest';
import type { Harness } from './harness';

export interface ReceivedMail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

function outboxOf(harness: Harness): string {
  const { mail } = harness.config;
  if (mail.kind !== 'outbox') throw new Error('Este teste usa a caixa local de e-mail.');
  return mail.directory;
}

/** Mensagens que a API entregou ao adaptador de teste para este endereço. */
export async function mailTo(harness: Harness, address: string): Promise<ReceivedMail[]> {
  const directory = outboxOf(harness);
  const names = await readdir(directory).catch(() => []);
  const messages = await Promise.all(
    names.sort().map(async (name) => {
      return JSON.parse(await readFile(join(directory, name), 'utf8')) as ReceivedMail;
    }),
  );
  return messages.filter((message) => message.to === address);
}

/** O envio acontece depois da resposta: espera chegar a quantidade pedida. */
export async function waitForMail(harness: Harness, address: string, count = 1) {
  return vi.waitFor(async () => {
    const messages = await mailTo(harness, address);
    expect(messages).toHaveLength(count);
    return messages;
  });
}

export function resetTokenIn(message: ReceivedMail | undefined): string {
  const token = /#token=([A-Za-z0-9_-]+)/.exec(message?.text ?? '')?.[1];
  if (!token) throw new Error('A mensagem não traz o link de redefinição.');
  return token;
}
