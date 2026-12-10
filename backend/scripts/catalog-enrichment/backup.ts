import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { renameSync } from 'node:fs';
import { BatchError } from './proposals';

export function backupBeforeApply(dump: () => boolean, verify: () => boolean) {
  if (!dump())
    throw new BatchError(
      'pg_dump falhou. Verifique a conexão, permissões, espaço e a versão do cliente PostgreSQL.',
    );
  if (!verify()) throw new BatchError('pg_restore não conseguiu ler o backup.');
}
export function backup(dir: string, url: URL) {
  const path = join(dir, 'backup-' + randomUUID() + '.dump');
  const temp = path + '.partial';
  const env = {
    PATH: process.env.PATH,
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGHOST: url.hostname.replace(/^\[|\]$/g, ''),
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username) || process.env.USER,
    PGPASSWORD: decodeURIComponent(url.password),
  };
  backupBeforeApply(
    () =>
      spawnSync('pg_dump', ['--no-password', '--format=custom', '--file', temp], {
        env,
        stdio: 'ignore',
      }).status === 0,
    () =>
      spawnSync('pg_restore', ['--file', '/dev/null', temp], { env, stdio: 'ignore' }).status === 0,
  );
  renameSync(temp, path);
  return path;
}
