import type { GoogleButtonRequest, GoogleWeb } from '../features/auth/google-web';

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const DEFAULT_WIDTH = 320;
/** Limites que o Google aceita para a largura do botão, em pixels. */
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;

/** O que o script do Google define em `google.accounts.id` e este adaptador usa. */
export interface GoogleIdentityApi {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select?: boolean;
    ux_mode?: 'popup';
  }): void;
  renderButton(
    host: HTMLElement,
    options: {
      type: 'standard';
      theme: 'outline';
      size: 'large';
      text: 'continue_with' | 'signup_with';
      shape: 'rectangular';
      logo_alignment: 'left';
      locale: string;
      width: number;
    },
  ): void;
}

interface GoogleWindow {
  readonly google?: { readonly accounts?: { readonly id?: GoogleIdentityApi } };
}

const defined = (): GoogleIdentityApi | undefined =>
  (window as unknown as GoogleWindow).google?.accounts?.id;

/** Carrega o script do Google uma vez; uma falha deixa a próxima tela tentar de novo. */
function scriptLoader(): () => Promise<GoogleIdentityApi> {
  let loading: Promise<GoogleIdentityApi> | null = null;
  return () => {
    const ready = defined();
    if (ready) return Promise.resolve(ready);
    loading ??= new Promise<GoogleIdentityApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.dataset.google = 'identity-services';
      const failed = () => {
        script.remove();
        loading = null;
        reject(new Error('Google Identity Services could not be loaded'));
      };
      script.onload = () => {
        const api = defined();
        if (api) resolve(api);
        else failed();
      };
      script.onerror = failed;
      document.head.append(script);
    });
    return loading;
  };
}

export interface GoogleIdentityServicesOptions {
  /** Como obter a API do Google; por padrão, carrega o script oficial. */
  readonly load?: () => Promise<GoogleIdentityApi>;
}

/**
 * O botão "Continuar com Google" da web (ADR-029), desenhado pelo Google Identity Services,
 * que o mantém na marca vigente e entrega o token de identidade. Nenhum token é guardado
 * aqui: quem o recebe o envia à API, que o confere.
 */
export function createGoogleIdentityServices(
  clientId: string,
  { load = scriptLoader() }: GoogleIdentityServicesOptions = {},
): GoogleWeb {
  return {
    renderButton(
      host: HTMLElement,
      { onCredential, onFailure, purpose = 'sign-in' }: GoogleButtonRequest,
    ) {
      let active = true;
      void load().then(
        (api) => {
          if (!active) return;
          // O Google guarda uma única resposta por página: a do botão desenhado por último.
          api.initialize({
            client_id: clientId,
            callback: ({ credential }) => {
              if (active && credential) onCredential(credential);
            },
            auto_select: false,
            ux_mode: 'popup',
          });
          api.renderButton(host, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            // Com uma conta do Google aberta no navegador, o próprio Google troca o texto por
            // "Continuar como …"; sem ela, o cadastro diz "Inscrever-se com o Google".
            text: purpose === 'sign-up' ? 'signup_with' : 'continue_with',
            shape: 'rectangular',
            logo_alignment: 'left',
            locale: 'pt-BR',
            width: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, host.clientWidth || DEFAULT_WIDTH)),
          });
        },
        () => {
          if (active) onFailure();
        },
      );
      return () => {
        active = false;
        host.replaceChildren();
      };
    },
  };
}
