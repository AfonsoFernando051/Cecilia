import { readFileSync } from 'node:fs';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const scenarios = ['catalog', 'setlist', 'download'];
const levels = [10, 50, 100, 250, 500];

export function checkLoad(rows) {
  const missing = new Set(scenarios.flatMap((name) => levels.map((n) => name + ':' + n)));
  let worstP95 = 0;
  let requests = 0;
  for (const row of rows) {
    const { scenario, concurrency, p50, p95, p99 } = row;
    if (
      !levels.includes(concurrency) ||
      !scenarios.includes(scenario) ||
      !missing.delete(scenario + ':' + concurrency) ||
      row.requests !== concurrency * 3 ||
      row.errors !== 0 ||
      ![p50, p95, p99].every(Number.isSafeInteger) ||
      p50 < 0 ||
      p50 > p95 ||
      p95 > p99
    )
      throw new Error('Medição inválida ou com erros.');
    requests += row.requests;
    if (concurrency === 100 && scenario !== 'download') worstP95 = Math.max(worstP95, p95);
  }
  if (missing.size) throw new Error('Relatório incompleto.');
  if (worstP95 > 500) throw new Error('RNF03 excedido.');
  return { requests, worstP95 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2);
  if (!files.length) process.exitCode = 1;
  for (const [index, file] of files.entries()) {
    try {
      const summary = checkLoad(JSON.parse(readFileSync(file, 'utf8')));
      process.stdout.write(JSON.stringify({ run: index + 1, ...summary }) + '\n');
    } catch {
      process.stderr.write(
        'Ensaio ' + (index + 1) + ': relatório inválido, erro de leitura ou RNF03 excedido.\n',
      );
      process.exitCode = 1;
    }
  }
}
