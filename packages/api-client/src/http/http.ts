import { ApiError, type ApiErrorKind } from '../errors';

export interface HttpOptions {
  /** Endereço da API até a versão, como `/api/v1`. */
  readonly baseUrl: string;
  readonly fetch: typeof globalThis.fetch;
}

export interface HttpRequest {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  /** Tipo de mídia do arquivo esperado: a resposta desse tipo chega em bytes. */
  readonly fileType?: string;
  readonly headers?: Record<string, string>;
}

export interface HttpReply {
  readonly status: number;
  readonly supportId?: string;
  /** `undefined` quando não há corpo JSON. */
  readonly body: unknown;
}

const KINDS: Readonly<Record<number, ApiErrorKind>> = {
  400: 'validation',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  // `If-Match` vencido: outra pessoa alterou o conteúdo.
  412: 'conflict',
  422: 'validation',
  429: 'rate_limited',
};

const serverCode = (body: unknown): string | undefined =>
  typeof body === 'object' && body && 'message' in body && typeof body.message === 'string'
    ? body.message
    : undefined;

export const errorFrom = ({ status, body, supportId }: HttpReply): ApiError =>
  new ApiError(KINDS[status] ?? 'server', serverCode(body), supportId);

/** Falha se a resposta não for a esperada, com o erro correspondente da API. */
export function expectStatus(reply: HttpReply, status: number): HttpReply {
  if (reply.status !== status) throw errorFrom(reply);
  return reply;
}

export type Send = (path: string, request?: HttpRequest) => Promise<HttpReply>;

/**
 * Requisições em nome da conta, que a sessão sabe autenticar: um acesso vencido é renovado
 * e o pedido repetido uma vez. Uma resposta 401 significa que a sessão acabou.
 */
export interface AuthorizedRequests {
  readonly send: Send;
  /** Requisições que qualquer pessoa pode fazer, com ou sem sessão: não a renovam nem a encerram. */
  readonly sendPublic: Send;
  /** Avisa quando um pedido descobre que a sessão acabou. Devolve o cancelamento do aviso. */
  readonly onEnded: (listener: () => void) => () => void;
}

/** Pede e devolve o corpo já conferido; falha se o status não for o esperado. */
export const requester =
  (send: Send) =>
  async <Result>(
    path: string,
    parse: (body: unknown) => Result,
    request?: HttpRequest,
    status = 200,
  ): Promise<Result> =>
    parse(expectStatus(await send(path, request), status).body);

const SUPPORT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function createSender(
  { baseUrl, fetch }: HttpOptions,
  credentials: 'same-origin' | 'omit',
): Send {
  return async (path, { method = 'GET', body, headers = {}, fileType } = {}) => {
    const hasBody = body !== undefined;
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        credentials,
        headers: hasBody ? { 'content-type': 'application/json', ...headers } : headers,
        ...(hasBody ? { body: JSON.stringify(body) } : {}),
      });
      if (
        fileType &&
        response.ok &&
        response.headers.get('content-type')?.split(';')[0] === fileType
      ) {
        return { status: response.status, body: await response.arrayBuffer() };
      }
      const text = await response.text();
      const id = response.status >= 500 ? response.headers.get('x-support-id') : null;
      return {
        status: response.status,
        body: parseJson(text),
        ...(id && SUPPORT_ID.test(id) ? { supportId: id } : {}),
      };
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
