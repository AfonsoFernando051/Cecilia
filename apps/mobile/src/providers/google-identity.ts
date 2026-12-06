import { IdentityProviderError } from '@missa/app-core';
import type * as GoogleLibrary from 'react-native-nitro-google-signin';
import type { GoogleClientIds } from './google-config';

/** Pede ao Google um token de identidade; `null` quando a pessoa desiste. */
export type GoogleIdentity = () => Promise<string | null>;

type Library = typeof GoogleLibrary;

/**
 * Carregada só no toque, porque o código nativo não existe no Expo Go nem na demonstração.
 * Com `require`: o Jest não executa `import()` fora de módulos ES.
 */
function loadLibrary(): Library {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-nitro-google-signin') as Library;
  } catch {
    throw new IdentityProviderError('failed');
  }
}

async function requestIdToken(
  { GoogleOneTapSignIn }: Library,
  ids: GoogleClientIds,
): Promise<string | null> {
  GoogleOneTapSignIn.configure({ ...ids });
  await GoogleOneTapSignIn.checkPlayServices();
  const response = await GoogleOneTapSignIn.presentExplicitSignIn();
  if (response.type === 'cancelled') return null;
  if (response.type === 'noSavedCredentialFound') throw new IdentityProviderError('no_account');
  const idToken = response.data?.idToken;
  if (!idToken) throw new IdentityProviderError('failed');
  // A sessão é a do Missa Música: o aparelho não guarda a do Google, e a próxima entrada
  // volta a perguntar a conta. Falhar aqui não invalida o token já obtido.
  await GoogleOneTapSignIn.signOut().catch(() => undefined);
  return idToken;
}

function translate({ isErrorWithCode, statusCodes }: Library, error: unknown): null {
  if (error instanceof IdentityProviderError) throw error;
  const code = isErrorWithCode(error) ? error.code : null;
  if (code === statusCodes.SIGN_IN_CANCELLED) return null;
  throw new IdentityProviderError(
    code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE ? 'play_services' : 'failed',
  );
}

/** Adaptador da biblioteca nativa (ADR-012), o único ponto do app que a conhece. */
export function createGoogleIdentity(ids: GoogleClientIds): GoogleIdentity {
  return async () => {
    const library = loadLibrary();
    try {
      return await requestIdToken(library, ids);
    } catch (error) {
      return translate(library, error);
    }
  };
}
