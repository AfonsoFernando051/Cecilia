import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';

const googleIdentity = 'https://accounts.google.com/gsi/';

export function proxy(request: NextRequest) {
  const nonce = randomBytes(16).toString('base64');
  const development = process.env.NODE_ENV === 'development';
  const policy = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}' ${googleIdentity}${development ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'unsafe-inline' ${googleIdentity}`,
    `frame-src ${googleIdentity}`,
    `connect-src 'self' ${googleIdentity}`,
    "img-src 'self' data: blob:",
    "worker-src 'self' blob:",
  ].join('; ');

  // O Next lê a política da requisição para aplicar o mesmo nonce aos scripts de hidratação.
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);
  headers.set('x-nonce', nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  matcher: ['/((?!api/|_next/|offline-worker.js|tuner-worklet.js|favicon.ico).*)'],
};
