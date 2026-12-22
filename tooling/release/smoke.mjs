import process from 'node:process';
import { pathToFileURL } from 'node:url';

const checks = [
  '/delete-account',
  '/api/v1/health',
  '/api/v1/health/ready',
  '/api/v1/health/operations',
  '/metrics',
  '/api/v1/metrics',
];

async function healthy(path, response) {
  if (path.endsWith('/metrics')) {
    await response.body?.cancel();
    return response.status === 404;
  }
  if (response.status !== 200) return false;
  const type = response.headers.get('content-type')?.split(';')[0];
  if (path === '/delete-account') {
    return type === 'text/html' && /<h1\b[^>]*>Excluir sua conta<\/h1>/.test(await response.text());
  }
  return type === 'application/json' && (await response.json()).status === 'ok';
}

export async function smoke(origin, request = fetch) {
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin) throw new Error('Origem inválida.');
  for (const path of checks) {
    try {
      const response = await request(new URL(path, url), {
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
      if (await healthy(path, response)) continue;
    } catch {
      // Não imprimir conteúdo, URLs com parâmetros ou detalhes da rede.
    }
    throw new Error('Falha na verificação de ' + path);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await smoke(process.argv[2]);
    process.stdout.write('Web, saúde da API e isolamento das métricas verificados.\n');
  } catch (error) {
    process.stderr.write(
      (error.message.startsWith('Falha na verificação de /')
        ? error.message
        : 'Informe uma origem HTTPS sem caminho ou credenciais.') + '\n',
    );
    process.exitCode = 1;
  }
}
