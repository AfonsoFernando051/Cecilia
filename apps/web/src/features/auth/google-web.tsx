'use client';

import { createContext, use, type ReactNode } from 'react';

export interface GoogleButtonRequest {
  /** A pessoa escolheu uma conta e o Google devolveu o token de identidade. */
  readonly onCredential: (idToken: string) => void;
  /** O Google não pôde ser carregado, ou recusou. */
  readonly onFailure: () => void;
  /** Tela de entrada ou de cadastro: muda o texto do botão. Padrão: entrada. */
  readonly purpose?: 'sign-in' | 'sign-up';
}

/**
 * O botão do Google na web (ADR-029). O Google o desenha, sempre com a marca vigente, e
 * entrega o token por conta própria. O adaptador fica em `providers`.
 */
export interface GoogleWeb {
  /** Desenha o botão em `host`; devolve o que o remove. */
  renderButton(host: HTMLElement, request: GoogleButtonRequest): () => void;
}

const GoogleWebContext = createContext<GoogleWeb | null>(null);

/** `null` onde o ambiente não tem client ID do Google: nenhuma tela o oferece. */
export function GoogleWebProvider({
  google,
  children,
}: {
  readonly google: GoogleWeb | null;
  readonly children: ReactNode;
}) {
  return <GoogleWebContext value={google}>{children}</GoogleWebContext>;
}

export const useGoogleWeb = (): GoogleWeb | null => use(GoogleWebContext);
