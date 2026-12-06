/**
 * `demo` usa o servidor simulado em memória; `real`, a API. Hoje o modo real liga só a
 * identidade (DEM-010).
 */
export type ApiMode = 'demo' | 'real';

/** Um valor desconhecido é erro de configuração: nunca vira demonstração por engano. */
export function readApiMode(value: string | undefined): ApiMode {
  if (!value || value === 'demo') return 'demo';
  if (value === 'real') return 'real';
  throw new Error(`Modo da API inválido: "${value}". Use "demo" ou "real".`);
}
