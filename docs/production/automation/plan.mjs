import process from 'node:process';
import console from 'node:console';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function requireDigest(value) {
  if (typeof value !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(value))
    throw new Error('Informe imagens imutáveis de API e web para ambas as versões.');
}

export function plan(input) {
  if (
    !['staging', 'production'].includes(input.environment) ||
    !['promote', 'rollback'].includes(input.mode)
  )
    throw new Error('Ambiente ou operação inválida.');
  if (typeof input.revision !== 'string' || !/^[0-9a-f]{40}$/.test(input.revision))
    throw new Error('Informe o SHA completo da revisão candidata.');
  for (const gate of ['ci', 'backup', 'compatible', 'approved']) {
    if (input[gate] !== true) throw new Error('Evidência pendente: ' + gate);
  }
  for (const pair of [input.current, input.candidate]) {
    requireDigest(pair?.api);
    requireDigest(pair?.web);
  }
  const rollback = input.mode === 'rollback';
  const images = rollback ? input.current : input.candidate;
  const api = { action: 'api', digest: images.api };
  const web = { action: 'web', digest: images.web };
  const ready = { action: 'check-ready' };
  const journey = { action: 'check-journey' };
  return rollback
    ? [web, { action: 'check-web' }, api, ready, journey]
    : [api, ready, web, journey];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    const steps = plan(input);
    process.stdout.write(
      JSON.stringify(
        { dryRun: true, environment: input.environment, revision: input.revision, steps },
        null,
        2,
      ) + '\n',
    );
  } catch {
    console.error('Simulação bloqueada. Confira JSON, evidências, revisão e imagens.');
    process.exitCode = 1;
  }
}
