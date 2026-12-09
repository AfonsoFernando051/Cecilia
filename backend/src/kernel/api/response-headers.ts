import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Cabeçalhos de toda resposta da API. Uma rota que precise de outra política de cache a
 * declara no próprio controller, que vale por vir depois.
 */
export function protectiveHeaders(
  _request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  next();
}
