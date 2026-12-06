const HTTP_URL = /^https?:\/\/[^/\s]+/;

/** Endereço da API no modo real. Sem ele o app mostra o problema, sem usar o mock. */
export function readApiUrl(value: string | undefined, { release }: { release: boolean }): string {
  if (!value || !HTTP_URL.test(value)) {
    throw new Error(
      'Modo real: defina EXPO_PUBLIC_API_URL com o endereço da API, terminando em /api/v1.',
    );
  }
  if (release && !value.startsWith('https://')) {
    throw new Error('Modo real: a versão publicada exige HTTPS em EXPO_PUBLIC_API_URL.');
  }
  return value.replace(/\/+$/, '');
}
