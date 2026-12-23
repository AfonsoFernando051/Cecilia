import process from 'node:process';
import { text } from 'node:stream/consumers';
import { pathToFileURL } from 'node:url';

const dayMs = 24 * 60 * 60 * 1000;

export function backupAge(backups, now) {
  let latest = -Infinity;
  for (const backup of backups) {
    if (backup.type !== 'full' || backup.status !== 'completed') continue;
    const start = Date.parse(backup.start);
    const stop = Date.parse(backup.stop);
    if (start <= stop && stop <= now) latest = Math.max(latest, start);
  }
  const age = now - latest;
  if (!Number.isFinite(age) || age > dayMs) throw new Error('Sem cópia completa recente.');
  return age;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const age = backupAge(JSON.parse(await text(process.stdin)), Date.now());
    process.stdout.write(JSON.stringify({ ageSeconds: Math.ceil(age / 1000) }) + '\n');
  } catch {
    process.stderr.write(
      'Não foi possível confirmar um backup completo iniciado nas últimas 24 horas.\n',
    );
    process.exitCode = 1;
  }
}
