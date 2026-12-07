import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';

/**
 * Troca o endereço da requisição (`@Ip()`, usado nos limites de tentativas) pelo informado no
 * cabeçalho da plataforma de hospedagem (ADR-024). Só pode ser usado quando a API não é
 * alcançável sem passar por um proxy que sobrescreve esse cabeçalho: senão, quem chama
 * escolhe o próprio endereço.
 */
export function clientAddressFrom(header: string) {
  return (request: IncomingMessage, _response: ServerResponse, next: () => void) => {
    const address = request.headers[header];
    // Um valor que não é endereço é ignorado: vale o da conexão.
    if (typeof address === 'string' && isIP(address)) {
      Object.defineProperty(request, 'ip', { value: address, configurable: true });
    }
    next();
  };
}
