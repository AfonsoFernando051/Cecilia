import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';

/**
 * Modo da API, fixado no build (README). `real` exige o endereço do backend: sem ele o
 * build falha, em vez de cair na demonstração.
 */
function apiRewrites() {
  const mode = process.env.NEXT_PUBLIC_API_MODE || 'demo';
  if (mode === 'demo') return [];
  if (mode !== 'real') {
    throw new Error(`NEXT_PUBLIC_API_MODE inválido: "${mode}". Use "demo" ou "real".`);
  }
  const target = process.env.API_PROXY_TARGET;
  if (!target || !URL.canParse(target)) {
    throw new Error(
      'Modo real: defina API_PROXY_TARGET com o endereço do backend (ex.: http://127.0.0.1:3001).',
    );
  }
  // Mesma origem para web e API: os cookies de sessão não precisam de CORS.
  return [{ source: '/api/v1/:path*', destination: `${new URL(target).origin}/api/v1/:path*` }];
}

const rewrites = apiRewrites();

/** @type {import('next').NextConfig} */
export default {
  env: { OFFLINE_SHELL_RELEASE: randomUUID() },
  transpilePackages: [
    '@missa/api-client',
    '@missa/app-core',
    '@missa/chords',
    '@missa/design-tokens',
    '@missa/domain',
    '@missa/i18n',
    '@missa/sync',
  ],
  // Só na imagem de homologação (ADR-024): servidor com apenas o que ele usa.
  ...(process.env.NEXT_OUTPUT === 'standalone'
    ? { output: 'standalone', outputFileTracingRoot: join(import.meta.dirname, '../..') }
    : {}),
  // Permite um build do modo real ao lado do build de demonstração.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  rewrites: async () => rewrites,
};
