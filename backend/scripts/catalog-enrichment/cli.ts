import { join, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Pool } from 'pg';
import { createApp } from '../../src/app';
import { readEnvironment } from '../../src/config';
import { Authentication } from '../../src/identity/application/authentication';
import { applyRow } from './apply';
import { atomicWrite, localTarget, prepare, propose, readApproved, selectBatch } from './batch';
import { backup } from './backup';
import { SearchJournal } from './journal';
import { RecordingSearch } from './providers';
import { BatchError } from './proposals';
function print(value: string) {
  process.stdout.write(value + '\n');
}
async function main() {
  process.umask(0o077);
  const [action, name, argument, ...extra] = process.argv.slice(2);
  if (!name || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name) || extra.length)
    throw new BatchError(
      'Uso: prepare LOTE [tamanho], propose LOTE ou apply LOTE CAMINHO_DO_CSV_APROVADO.',
    );
  const url = localTarget(process.env);
  const target = createHash('sha256')
    .update(url.host + url.pathname)
    .digest('hex')
    .slice(0, 12);
  const root = resolve('.catalog-enrichment', target);
  const dir = join(root, name);
  if (action === 'prepare') {
    const limit = Number(argument ?? 20);
    if (!Number.isSafeInteger(limit) || limit < 1)
      throw new BatchError('Tamanho de lote inválido.');
    const pool = new Pool({
      connectionString: url.href,
      options: '-c default_transaction_read_only=on',
    });
    try {
      const size = await prepare(root, name, (ids) => selectBatch(pool, ids, limit));
      print(size + ' músicas. Classificação: ' + join(dir, 'classificacao.csv'));
    } finally {
      await pool.end();
    }
  } else if (action === 'propose' && !argument) {
    const journal = new SearchJournal(join(root, 'buscas.sqlite'));
    try {
      print(JSON.stringify(await propose(dir, new RecordingSearch(process.env), journal)));
      print(join(dir, 'propostas.csv'));
    } finally {
      journal.close();
    }
  } else if (action === 'apply' && argument) {
    const rows = readApproved(dir, resolve(argument));
    const token = process.env.CATALOG_MODERATOR_TOKEN;
    if (!token)
      throw new BatchError(
        'Defina CATALOG_MODERATOR_TOKEN com um token de acesso vigente da moderação.',
      );
    const app = await createApp(readEnvironment(process.env), {
      logger: false,
      abortOnError: false,
    });
    try {
      if (!(await app.get(Authentication).authenticate(token))?.user.isModerator)
        throw new BatchError('É necessária uma sessão ativa da moderação.');
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      print('Backup conferido: ' + backup(dir, url));
      const report = [];
      for (const { row, original } of rows) {
        report.push({ id: row.id, resultado: await applyRow(app, token, row, original) });
      }
      atomicWrite(join(dir, 'aplicacao.json'), JSON.stringify(report, null, 2));
      print(
        JSON.stringify({
          processadas: report.length,
          aplicadas: report.filter((r) => r.resultado === 'aplicada').length,
          revisar: report.filter((r) => r.resultado === 'revisar').length,
        }),
      );
    } finally {
      await app.close();
    }
  } else throw new BatchError('Comando ou argumentos inválidos.');
}
main().catch((error: unknown) => {
  console.error(
    error instanceof BatchError
      ? error.message
      : 'Falha na operação. Confira arquivos, conexão e configuração local.',
  );
  process.exitCode = 1;
});
