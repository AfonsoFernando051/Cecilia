import process from 'node:process';
import { text } from 'node:stream/consumers';

try {
  const checks = JSON.parse(await text(process.stdin));
  const machines = Object.values(checks);
  if (
    Array.isArray(checks) ||
    machines.length === 0 ||
    !machines.every((entries) => {
      if (!Array.isArray(entries)) return false;
      const ready = entries.filter((check) => check.name === 'ready');
      return ready.length > 0 && ready.every((check) => check.status === 'passing');
    })
  )
    throw new Error();
} catch {
  process.stderr.write('API sem prontidão confirmada. Publicação da web interrompida.\n');
  process.exitCode = 1;
}
