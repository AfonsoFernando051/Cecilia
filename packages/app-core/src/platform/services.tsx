'use client';

import type { ApiClient } from '@missa/api-client';
import type { OfflineStore } from '@missa/sync';
import { createContext, use, type ReactNode } from 'react';
import type { ApiMode } from './api-mode';
import { type Messages, interfaceMessages } from '@missa/i18n';

/** O que o aparelho sabe da própria conexão. */
export interface NetworkStatus {
  isOnline(): boolean;
  /** Avisa a cada mudança; devolve o cancelamento. */
  subscribe(listener: () => void): () => void;
}

/** Portas que cada plataforma fornece na sua raiz de composição. */
export interface PlatformServices {
  /** Fonte de dados: o mock em memória no modo demo; o cliente HTTP no modo real. */
  readonly api: ApiClient;
  readonly apiMode: ApiMode;
  /** Relógio injetável, para telas e testes não dependerem da hora real. */
  readonly clock: () => Date;
  /** Identificador único (a plataforma decide como gerar). */
  readonly createId: () => string;
  /** Hash usado para conferir o conteúdo baixado. */
  readonly hashContent: (content: string) => string;
  /**
   * Abre o armazenamento das cópias offline de uma conta neste aparelho (ADR-016). Cada conta
   * tem o seu, e sem conta não se abre nenhum. Sem esta porta, valem cópias em memória, que
   * somem ao reiniciar (modo demonstração), e o modo real não oferece downloads.
   */
  readonly openOfflineStore?: ((accountId: string) => OfflineStore) | undefined;
  /**
   * Avisa quando vale conferir as cópias com o servidor: a conexão voltou ou o app voltou ao
   * primeiro plano (ADR-004). Devolve o cancelamento. A conferência ao abrir o app não depende
   * desta porta.
   */
  readonly syncTriggers?: ((listener: () => void) => () => void) | undefined;
  /** Abre um endereço fora do app (navegador ou app do serviço); falha se não conseguir. */
  readonly openLink: (url: string) => Promise<void>;
  /** Entrega um PDF ao fluxo de download ou compartilhamento da plataforma. */
  readonly savePdf?: (file: ArrayBuffer, filename: string) => Promise<void>;
  /** Sem esta porta, o app não tem como saber que está sem rede. */
  readonly network?: NetworkStatus | undefined;
  /**
   * Pede ao Google o token de identidade, onde a plataforma o faz sob demanda (o aparelho,
   * ADR-012). `null` quando a pessoa desiste. Na web o botão do Google entrega o token por
   * conta própria, e esta porta não existe.
   */
  readonly googleIdentity?: (() => Promise<string | null>) | undefined;
  /** Textos da interface no idioma escolhido pelo app (ADR-027). Sem eles, pt-BR. */
  readonly messages?: Messages | undefined;
}

const ServicesContext = createContext<PlatformServices | null>(null);

export function ServicesProvider({
  services,
  children,
}: {
  services: PlatformServices;
  children: ReactNode;
}) {
  return <ServicesContext value={services}>{children}</ServicesContext>;
}

function useServices(): PlatformServices {
  const services = use(ServicesContext);
  if (!services) throw new Error('AppCoreProvider ausente');
  return services;
}

export const useApi = () => useServices().api;
export const useApiMode = () => useServices().apiMode;
export const useClock = () => useServices().clock;
export const useCreateId = () => useServices().createId;
export const useContentHash = () => useServices().hashContent;
export const useOpenOfflineStore = () => useServices().openOfflineStore;
export const useSyncTriggers = () => useServices().syncTriggers;
export const useGoogleIdentity = () => useServices().googleIdentity;
export const useOpenLink = () => useServices().openLink;
export const useSavePdf = () => useServices().savePdf;
export const useNetworkStatus = () => useServices().network;

export function useMessages(): Messages {
  // Sem provedor, como num componente de apresentação mostrado sozinho, vale o português.
  return use(ServicesContext)?.messages ?? interfaceMessages;
}
