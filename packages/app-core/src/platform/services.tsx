'use client';

import type { ApiClient } from '@missa/api-client';
import { createContext, use, type ReactNode } from 'react';

/** Portas que cada plataforma fornece na sua raiz de composição. */
export interface PlatformServices {
  /** Fonte de dados: hoje o mock em memória; em E2, um cliente HTTP. */
  readonly api: ApiClient;
  /** Relógio injetável, para telas e testes não dependerem da hora real. */
  readonly clock: () => Date;
  /** Identificador único (a plataforma decide como gerar). */
  readonly createId: () => string;
  /** Hash usado para conferir o conteúdo baixado. */
  readonly hashContent: (content: string) => string;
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
export const useClock = () => useServices().clock;
export const useCreateId = () => useServices().createId;
export const useContentHash = () => useServices().hashContent;
