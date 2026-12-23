/**
 * Chave de build do afinador na web: `NEXT_PUBLIC_TUNER=off` tira a rota, as entradas e o que o
 * service worker guarda dele. Sem a variável, o afinador está ligado. O app não é afetado.
 */
export function tunerEnabled(): boolean {
  return process.env.NEXT_PUBLIC_TUNER !== 'off';
}
