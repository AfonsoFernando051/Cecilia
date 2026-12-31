'use client';

import type { ChosenShapes } from '@missa/chords';
import type { ApiClient, DeviceSubscription, PushConfig, PushPlatform } from '@missa/api-client';
import type { PcmBlock } from '@missa/chords';
import type { OfflineStore } from '@missa/sync';
import { createContext, use, type ReactNode } from 'react';
import type { ChoiceStore } from '../preferences/choice-store';
import type { ReadingInstrumentStore } from '../preferences/reading-instrument';
import type { ApiMode } from './api-mode';
import { type Messages, interfaceMessages } from '@missa/i18n';

/** O que o aparelho sabe da própria conexão. */
export interface NetworkStatus {
  isOnline(): boolean;
  /** Avisa a cada mudança; devolve o cancelamento. */
  subscribe(listener: () => void): () => void;
}

/** Por que o microfone não abriu (ADR-033). */
export type MicrophoneFailure =
  /** A pessoa recusou; ainda dá para pedir de novo. Na web, toda recusa chega assim. */
  | 'denied'
  /** O sistema não pergunta mais: só as configurações do aparelho liberam. */
  | 'blocked'
  | 'no-microphone'
  /** Outro app usa o microfone. */
  | 'busy'
  /** Sem a API ou fora de contexto seguro (HTTPS). */
  | 'unsupported'
  /** O navegador só libera o som depois de um toque da pessoa, como no Safari. */
  | 'needs-gesture';

export type MicrophoneStart =
  | { readonly ok: true; readonly stop: () => void }
  | { readonly ok: false; readonly failure: MicrophoneFailure };

/** O microfone do aparelho, para o afinador e o Treino vocal (BR26). */
export interface MicrophoneSource {
  /**
   * Pede a permissão, se preciso, e passa a entregar blocos contínuos, mono, de −1 a 1. Nunca
   * grava nem guarda o som. `stop` apaga o indicador de microfone do sistema.
   */
  start(onBlock: (block: PcmBlock) => void): Promise<MicrophoneStart>;
  /**
   * Só no app: se `start` vai abrir a janela de permissão do sistema, para a tela explicar o uso
   * antes dela. Consultar não pede nada.
   */
  readonly willAsk?: (() => Promise<boolean>) | undefined;
  /**
   * A plataforma cala o som do app enquanto escuta, como o iOS com o `expo-audio` do SDK 58. O
   * afinador não toca nada; o Treino vocal, que alterna som e voz, não usa o microfone aí.
   */
  readonly silencesPlayback?: boolean | undefined;
  /** Só no app: abre as configurações do aparelho quando a permissão foi bloqueada. */
  readonly openSettings?: (() => Promise<void>) | undefined;
}

/** Se o app ou a aba está à vista: em segundo plano, a captura para (BR26). */
export interface AppVisibility {
  isVisible(): boolean;
  /** Avisa a cada mudança; devolve o cancelamento. */
  subscribe(listener: () => void): () => void;
}

/** Por que o aparelho ou o navegador não recebe os avisos (BR45). */
export type PushDeviceFailure =
  /** A pessoa recusou; ainda dá para pedir de novo. */
  | 'denied'
  /** O sistema não pergunta mais: só as configurações do aparelho ou do site liberam. */
  | 'blocked'
  | 'unsupported'
  /** O serviço de push não respondeu desta vez. */
  | 'failed';

export type PushDeviceRegistration =
  | { readonly ok: true; readonly subscription: DeviceSubscription }
  | { readonly ok: false; readonly failure: PushDeviceFailure };

/** As notificações do aparelho ou do navegador, para os avisos do servidor (ADR-044). */
export interface PushDevice {
  /** O serviço que entrega os avisos aqui: o FCM no Android, o APNs no iOS, o do navegador. */
  readonly platform: PushPlatform;
  /** Só o navegador: o que já impede ativar, sem perguntar nada. `null` quando dá para tentar. */
  readonly refusal?:
    (() => Extract<PushDeviceFailure, 'blocked' | 'unsupported'> | null) | undefined;
  /**
   * Pede a permissão do sistema, se preciso, e dá o endereço deste aparelho. Só pelo gesto da
   * pessoa em "Ativar neste aparelho", nunca sozinho (BR45). O navegador usa a chave do servidor.
   */
  register(config: PushConfig): Promise<PushDeviceRegistration>;
  /**
   * O endereço, sem perguntar nada; `null` sem a permissão. Renova a inscrição ao abrir o app. Com
   * `expired`, o serviço de push já não aceita o que este aparelho tinha.
   */
  currentSubscription(
    config: PushConfig,
    options: { readonly expired: boolean },
  ): Promise<DeviceSubscription | null>;
  /**
   * Só o navegador: desfaz a inscrição que ele guarda e tira da tela os avisos, depois de a pessoa
   * desativá-los ou sair. Um aviso já a caminho não aparece para quem usar o navegador depois.
   * Pode nunca terminar: não faça a pessoa esperar.
   */
  readonly forget?: (() => Promise<void>) | undefined;
  /**
   * Avisa quando a pessoa toca num aviso, com o evento dele, inclusive o toque que abriu o app.
   * Devolve o cancelamento.
   */
  onOpenEvent(listener: (eventId: string) => void): () => void;
  /**
   * Só o app: avisa quando a pessoa toca num aviso de contas novas (BR85). Na web, o service worker
   * abre a área sozinho.
   */
  readonly onOpenAccounts?: ((listener: () => void) => () => void) | undefined;
  /** Abre as configurações do app, quando o sistema não pergunta mais. */
  readonly openSettings?: (() => Promise<void>) | undefined;
}

/** Portas que cada plataforma fornece na sua raiz de composição. */
/** Quadros da tela, para o que o app anima por conta própria, como a rolagem automática (BR38). */
export interface FrameScheduler {
  /** Chama `callback` no próximo quadro, com o instante em milissegundos. */
  request(callback: (time: number) => void): number;
  cancel(handle: number): void;
}

/**
 * O ministério escolhido nesta visita. Na web, sobrevive a recarregar a página, para ninguém mudar
 * de ministério no meio do trabalho, e some ao fechar a aba.
 */
export interface MinistryChoice {
  read(): string | null;
  write(ministryId: string | null): void;
}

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
  /** Entrega um arquivo, do tipo de mídia `type`, ao download ou ao compartilhamento da plataforma. */
  readonly saveFile?: (file: ArrayBuffer, filename: string, type: string) => Promise<void>;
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
  /** Microfone do afinador. Sem ele, ou sem `appVisibility`, o afinador não aparece. */
  readonly microphone?: MicrophoneSource | undefined;
  readonly appVisibility?: AppVisibility | undefined;
  /** Sem ela, a escolha vale enquanto o app estiver aberto. */
  readonly ministryChoice?: MinistryChoice | undefined;
  /** Quadros da tela. Sem eles, a rolagem automática não aparece. */
  readonly frames?: FrameScheduler | undefined;
  /** Notificações do aparelho. Sem elas, o Perfil não oferece ativar os avisos aqui. */
  readonly pushDevice?: PushDevice | undefined;
  /** Instrumento de quem lê, neste aparelho. Sem ela, a escolha vale enquanto o app estiver aberto. */
  readonly readingInstrument?: ReadingInstrumentStore | undefined;
  /** Se os desenhos dos acordes aparecem, neste aparelho. Sem ela, vale enquanto o app estiver aberto. */
  readonly chordDiagrams?: ChoiceStore<boolean> | undefined;
  /** Forma escolhida para cada acorde, neste aparelho. Sem ela, vale enquanto o app estiver aberto. */
  readonly chordShapes?: ChoiceStore<ChosenShapes> | undefined;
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
export const useSaveFile = () => useServices().saveFile;
export const useNetworkStatus = () => useServices().network;
export const useMicrophone = () => useServices().microphone;
export const useMinistryChoice = () => useServices().ministryChoice;
export const useFrames = () => useServices().frames;
export const useAppVisibility = () => useServices().appVisibility;
export const usePushDevice = () => useServices().pushDevice;
export const useReadingInstrumentStore = () => useServices().readingInstrument;
export const useChordDiagramsStore = () => useServices().chordDiagrams;
export const useChordShapesStore = () => useServices().chordShapes;

export function useMessages(): Messages {
  // Sem provedor, como num componente de apresentação mostrado sozinho, vale o português.
  return use(ServicesContext)?.messages ?? interfaceMessages;
}
