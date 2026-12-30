import { ptBR } from '@missa/i18n';
import { createServer, type Server, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { SmtpMailer } from '../src/identity/infrastructure/smtp-mailer';

/** Servidor SMTP mínimo, sem TLS nem autenticação, que guarda o que recebeu. */
async function startSmtpServer(host: string) {
  const received: string[] = [];
  const server: Server = createServer((socket: Socket) => {
    let data: string[] | null = null;
    let pending = '';
    const reply = (line: string) => socket.write(`${line}\r\n`);
    reply('220 teste');
    socket.on('data', (chunk) => {
      pending += chunk.toString('utf8');
      const lines = pending.split('\r\n');
      pending = lines.pop() ?? '';
      for (const line of lines) {
        if (data) {
          if (line === '.') {
            received.push(data.join('\r\n'));
            data = null;
            reply('250 recebido');
          } else data.push(line);
          continue;
        }
        const command = line.split(' ')[0]?.toUpperCase();
        if (command === 'DATA') {
          data = [];
          reply('354 envie');
        } else if (command === 'QUIT') reply('221 tchau');
        else if (command === 'STARTTLS') reply('502 comando nao suportado');
        else reply('250 ok');
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, host, resolve));
  const { port } = server.address() as AddressInfo;
  return { received, port, close: () => server.close() };
}

const decodeQuotedPrintable = (body: string) =>
  Buffer.from(
    body
      .replaceAll('=\r\n', '')
      .replace(/=([0-9A-F]{2})/g, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16))),
    'latin1',
  ).toString('utf8');

const message = {
  to: 'ana@example.test',
  link: 'https://app.example.test/reset-password#token=um-token-de-teste',
  minutes: 30,
};

let server: Awaited<ReturnType<typeof startSmtpServer>> | undefined;

afterEach(() => server?.close());

describe('SmtpMailer', () => {
  it('delivers the reset link to the address through the configured server', async () => {
    server = await startSmtpServer('127.0.0.1');
    const mailer = new SmtpMailer(
      `smtp://127.0.0.1:${server.port}`,
      'nao-responda@example.test',
      ptBR,
      'https://app.example.test/admin',
    );

    await mailer.sendPasswordReset(message);

    const [raw = ''] = server.received;
    expect(raw).toContain('To: ana@example.test');
    expect(raw).toContain('From: nao-responda@example.test');
    expect(decodeQuotedPrintable(raw)).toContain(message.link);
  });

  it('delivers the notice of an account deletion request', async () => {
    server = await startSmtpServer('127.0.0.1');
    const mailer = new SmtpMailer(
      `smtp://127.0.0.1:${server.port}`,
      'nao-responda@example.test',
      ptBR,
      'https://app.example.test/admin',
    );

    await mailer.sendAccountDeletionNotice({ to: 'ana@example.test', graceDays: 15 });

    const [raw = ''] = server.received;
    expect(raw).toContain('To: ana@example.test');
    expect(decodeQuotedPrintable(raw)).toContain('15 dias');
  });

  it('refuses to send to another host over a connection without TLS', async () => {
    // 127.0.0.2 também é a própria máquina, mas não é tratada como local.
    server = await startSmtpServer('127.0.0.2');
    const mailer = new SmtpMailer(
      `smtp://127.0.0.2:${server.port}`,
      'nao-responda@example.test',
      ptBR,
      'https://app.example.test/admin',
    );

    await expect(mailer.sendPasswordReset(message)).rejects.toThrow(/TLS/i);

    expect(server.received).toEqual([]);
  });
});
