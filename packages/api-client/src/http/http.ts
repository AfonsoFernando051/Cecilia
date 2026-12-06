import { ApiError, type ApiErrorKind } from '../errors';

export interface HttpOptions {
  /** Endereço da API até a versão, como `/api/v1`. */
  readonly baseUrl: string;
  readonly fetch: typeof globalThis.fetch;
}

export interface HttpRequest {
  readonly method?: 'GET' | 'POST';
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

export interface HttpReply {
  readonly status: number;
  /** `undefined` quando não há corpo JSON. */
  readonly body: unknown;
}

const KINDS: Readonly<Record<number, ApiErrorKind>> = {
  400: 'validation',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  422: 'validation',
  429: 'rate_limited',
};

const serverCode = (body: unknown): string | undefined =>
  typeof body === 'object' && body && 'message' in body && typeof body.message === 'string'
    ? body.message
    : undefined;

export const errorFrom = ({ status, body }: HttpReply): ApiError =>
  new ApiError(KINDS[status] ?? 'server', serverCode(body));

/** Falha se a resposta não for a esperada, com o erro correspondente da API. */
export function expectStatus(reply: HttpReply, status: number): HttpReply {
  if (reply.status !== status) throw errorFrom(reply);
  return reply;
}

export type Send = (path: string, request?: HttpRequest) => Promise<HttpReply>;

export function createSender(
  { baseUrl, fetch }: HttpOptions,
  credentials: 'same-origin' | 'omit',
): Send {
  return async (path, { method = 'GET', body, headers = {} } = {}) => {
    const hasBody = body !== undefined;
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        credentials,
        headers: hasBody ? { 'content-type': 'application/json', ...headers } : headers,
        ...(hasBody ? { body: JSON.stringify(body) } : {}),
      });
      const text = await response.text();
      return { status: response.status, body: parseJson(text) };
    } catch {
      throw new ApiError('network');
    }
  };
}

/** Um proxy pode responder HTML num erro: nesse caso vale só o status. */
function parseJson(text: string): unknown {
  try {
    return text ? (JSON.parse(text) as unknown) : undefined;
  } catch {
    return undefined;
  }
}
