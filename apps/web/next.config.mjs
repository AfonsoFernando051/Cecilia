import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';

/**
 * Modo da API, fixado no build (README). `real` exige o endereço do backend: sem ele o
 * build falha, em vez de cair na demonstração.
 */
function apiOriginOf() {
  const mode = process.env.NEXT_PUBLIC_API_MODE || 'demo';
  if (process.env.NEXT_OUTPUT === 'standalone' && mode !== 'real') {
    throw new Error('Publicação recusada. Use NEXT_PUBLIC_API_MODE=real.');
  }
  if (mode === 'demo') return '';
  if (mode !== 'real') {
    throw new Error(`NEXT_PUBLIC_API_MODE inválido: "${mode}". Use "demo" ou "real".`);
  }
  const target = process.env.API_PROXY_TARGET;
  if (!target || !URL.canParse(target)) {
    throw new Error(
      'Modo real: defina API_PROXY_TARGET com o endereço do backend (ex.: http://127.0.0.1:3001).',
    );
  }
  const proxy = new URL(target);
  if (
    !['https:', 'http:'].includes(proxy.protocol) ||
    proxy.username ||
    proxy.password ||
    proxy.pathname !== '/' ||
    proxy.search ||
    proxy.hash
  ) {
    throw new Error('API_PROXY_TARGET deve ser uma origem HTTP ou HTTPS sem credenciais.');
  }
  return proxy.origin;
}

/**
 * Client ID Web do Google (ADR-029): sem ele, a web não oferece o Google. Um valor que não é
 * um client ID provavelmente é um segredo colado no lugar errado, e o build o recusa sem
 * repeti-lo.
 */
function checkGoogleClientId() {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (clientId && !clientId.endsWith('.apps.googleusercontent.com')) {
    throw new Error(
      'NEXT_PUBLIC_GOOGLE_CLIENT_ID inválido: use o client ID Web do Google (termina em .apps.googleusercontent.com).',
    );
  }
}
checkGoogleClientId();

const apiOrigin = apiOriginOf();
// Mesma origem para web e API: os cookies de sessão não precisam de CORS.
const rewrites = apiOrigin
  ? [{ source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` }]
  : [];

/**
 * Para toda página: sem moldura de outro site (cliques disfarçados), sem adivinhar o tipo
 * do arquivo, sem mandar a rota completa a outros sites e com o microfone só para a própria
 * origem, que o usa no afinador: nenhum iframe de fora, como o do Google, pode pedi-lo
 * (ADR-033). O navegador também passa a só falar HTTPS com a origem, por dois anos e em
 * todos os subdomínios, fechando a janela de downgrade na primeira visita. A janela fica
 * isolada de outras origens (vazamentos entre contextos), mas ainda conversa com os popups
 * que ela abre, como o do Login com Google. A política de conteúdo (CSP) fica à parte:
 * depende do script inline da paleta, do worker offline e do worklet do afinador.
 */
const protectiveHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'microphone=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
];

/** @type {import('next').NextConfig} */
export default {
  env: {
    OFFLINE_SHELL_RELEASE: randomUUID(),
    // As páginas abertas são montadas no servidor da web, que fala direto com a API (ADR-053).
    // Só `providers/public-songs.ts`, que não vai ao navegador, lê este endereço.
    API_ORIGIN: apiOrigin,
  },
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
  // Em `next dev`, o indicador do Next fica num canto da tela e, no celular, cobre a barra de
  // seções ou o cabeçalho: um toque em "Início" abria o menu dele. Os erros de build e de
  // execução continuam aparecendo no painel do Next.
  devIndicators: false,
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: protectiveHeaders }],
  // A sessão só vale na origem que a API conhece (WEB_ORIGINS): pelo `www`, ninguém entraria.
  redirects: async () => [
    {
      source: '/:path*',
      has: [{ type: 'host', value: 'www.appcecilia.com.br' }],
      destination: 'https://appcecilia.com.br/:path*',
      permanent: true,
    },
  ],
  rewrites: async () => rewrites,
};
