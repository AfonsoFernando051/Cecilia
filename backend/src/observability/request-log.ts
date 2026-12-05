import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** Só metadados: nunca cabeçalhos, corpo, parâmetros ou a URL recebida (RNF08). */
export interface RequestLogEntry {
  readonly level: 'info' | 'error';
  readonly requestId: string;
  readonly method: string;
  /** Padrão da rota, como `/api/v1/events/:eventId`; `unmatched` se nenhuma atendeu. */
  readonly route: string;
  readonly status: number;
  readonly durationMs: number;
}

export type RequestLog = (entry: RequestLogEntry) => void;

export const writeRequestLog: RequestLog = (entry) => {
  process.stdout.write(`${JSON.stringify(entry)}\n`);
};

/** Aceita o ID de quem chamou só se não puder forjar nem inflar o registro. */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

type RoutedRequest = IncomingMessage & { route?: { path?: unknown } };

function requestIdOf(request: IncomingMessage): string {
  const received = request.headers['x-request-id'];
  return typeof received === 'string' && SAFE_REQUEST_ID.test(received) ? received : randomUUID();
}

/** O Nest responde caminhos desconhecidos por uma rota curinga; nenhuma rota nossa usa `*`. */
function routeOf(request: RoutedRequest): string {
  const path = request.route?.path;
  return typeof path === 'string' && !path.includes('*') ? path : 'unmatched';
}

/** Identifica cada requisição, devolve o ID em `X-Request-Id` e registra o desfecho. */
export function requestLogging(write: RequestLog) {
  return (request: RoutedRequest, response: ServerResponse, next: () => void) => {
    const requestId = requestIdOf(request);
    response.setHeader('X-Request-Id', requestId);
    const startedAt = performance.now();
    // `close` também acontece quando o cliente desiste antes da resposta.
    response.on('close', () => {
      write({
        level: response.statusCode >= 500 ? 'error' : 'info',
        requestId,
        method: request.method ?? '',
        route: routeOf(request),
        status: response.statusCode,
        durationMs: Math.round(performance.now() - startedAt),
      });
    });
    next();
  };
}
