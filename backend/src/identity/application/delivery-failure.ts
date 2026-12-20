const CODE = /^[A-Z][A-Z0-9_]{1,31}$/;

/**
 * O registro de uma falha de envio de e-mail. O código do erro (EAUTH, ETIMEDOUT…) e o código
 * de resposta do servidor dizem o porquê; a mensagem pode conter o endereço ou o link e nunca
 * entra no registro.
 */
export function describeDeliveryFailure(fact: string, error: unknown): string {
  if (typeof error !== 'object' || error === null) return fact;
  const { code, responseCode } = error as { code?: unknown; responseCode?: unknown };
  const parts = [
    typeof code === 'string' && CODE.test(code) ? code : null,
    typeof responseCode === 'number' && Number.isInteger(responseCode)
      ? String(responseCode)
      : null,
  ].filter((part): part is string => part !== null);
  return parts.length ? `${fact} (${parts.join(' ')})` : fact;
}
