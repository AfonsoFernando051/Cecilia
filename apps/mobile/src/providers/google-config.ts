export interface GoogleClientIds {
  /** Client ID do tipo "Web": é a audiência do token que a API confere. */
  readonly webClientId: string;
  readonly iosClientId?: string;
}

const SUFFIX = '.apps.googleusercontent.com';

/** A mensagem cita só o nome da variável: alguém pode ter colado um segredo nela. */
function clientId(name: string, value: string | undefined): string {
  if (!value?.endsWith(SUFFIX)) {
    throw new Error(`Entrada com Google: defina ${name} com um client ID do Google (${SUFFIX}).`);
  }
  return value;
}

/**
 * Client IDs do Google, que não são segredos (ADR-012). Sem nenhum, a entrada com Google
 * fica desligada; pela metade, é erro de configuração.
 */
export function readGoogleClientIds(
  {
    webClientId,
    iosClientId,
  }: { webClientId?: string | undefined; iosClientId?: string | undefined },
  platform: string,
): GoogleClientIds | null {
  if (!webClientId && !iosClientId) return null;
  const web = clientId('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', webClientId);
  if (platform !== 'ios' && !iosClientId) return { webClientId: web };
  return {
    webClientId: web,
    iosClientId: clientId('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID', iosClientId),
  };
}
