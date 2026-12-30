import type {
  NotificationPreferences,
  ReminderKind,
  RosterNoticeKind,
  RosterNoticeSubject,
  SignupNoticePreferences,
} from '@missa/domain';

/** Os motivos de um aviso sobre um evento. */
export type EventNoticeKind = ReminderKind | RosterNoticeKind;
/** Todos os motivos de um aviso. */
export type NoticeKind = EventNoticeKind | 'signup';

/** Onde o aviso chega: o FCM no Android, o APNs no iOS e o Web Push no navegador (ADR-044). */
export type PushPlatform = 'android' | 'ios' | 'web';
/** As plataformas do app, em que o aparelho dá um token. */
export type NativePushPlatform = Exclude<PushPlatform, 'web'>;

/** As chaves da inscrição do navegador para cifrar o aviso (RFC 8291), em base64url. */
export interface WebPushKeys {
  /** Ponto P-256 não comprimido, 65 octetos. */
  readonly p256dh: string;
  /** Segredo de autenticação, 16 octetos. */
  readonly auth: string;
}

/**
 * Para onde o serviço de push leva o aviso: o token do FCM ou do APNs, ou o endereço e as chaves
 * da inscrição do navegador. Nada disso vai para logs nem métricas (BR45).
 */
export type PushAddress =
  | { readonly platform: NativePushPlatform; readonly token: string }
  | { readonly platform: 'web'; readonly endpoint: string; readonly keys: WebPushKeys };

export type WebPushAddress = Extract<PushAddress, { platform: 'web' }>;

export interface NotificationPreferencesRepository {
  /** `null` quando a pessoa nunca mudou nada: valem os padrões. */
  find(userId: string): Promise<NotificationPreferences | null>;
  save(userId: string, preferences: NotificationPreferences): Promise<void>;
}

export type NewPushSubscription = {
  readonly id: string;
  readonly userId: string;
  readonly sessionId: string;
} & PushAddress;

/** O aparelho da sessão recebe os avisos, ou perdeu o endereço e espera o novo. */
export type DeviceState = 'active' | 'expired';

export interface PushSubscriptionRepository {
  /**
   * Liga o aparelho à sessão, no lugar do que ela tinha. O mesmo token ou o mesmo endereço do
   * navegador, numa sessão anterior ou de outra conta, passa para esta: o aparelho é um só.
   */
  register(subscription: NewPushSubscription): Promise<void>;
  /** Troca o endereço da sessão que ainda tem inscrição; `false`, sem gravar nada, se não tem. */
  renew(subscription: NewPushSubscription): Promise<boolean>;
  /** `null` quando a sessão não tem aparelho inscrito. */
  deviceState(sessionId: string): Promise<DeviceState | null>;
  removeOfSession(sessionId: string): Promise<void>;
  /** Apaga as inscrições das sessões encerradas ou vencidas: sair desfaz a ativação (BR45). */
  removeOfEndedSessions(): Promise<void>;
  /**
   * O serviço de push disse que o token ou o endereço não vale mais. A inscrição fica, sem receber
   * nada: a pessoa não desativou os avisos, e a próxima abertura dá o endereço novo (BR45).
   */
  markExpired(subscriptionId: string): Promise<void>;
  markUsed(subscriptionId: string): Promise<void>;
}

export type DeviceOfRecipient = { readonly id: string } & PushAddress;

export interface Delivery {
  readonly userId: string;
  readonly eventId: string;
  readonly kind: EventNoticeKind;
  readonly dueAt: Date;
}

/** Um membro ativo do ministério do evento, com os aparelhos inscritos em sessões ativas. */
export interface ReminderRecipient {
  readonly eventId: string;
  readonly title: string;
  readonly startsAt: Date;
  /** Fuso IANA do local: o dia e a hora do aviso são os de lá. */
  readonly timezone: string;
  readonly createdAt: Date;
  readonly setlistPublished: boolean;
  readonly userId: string;
  readonly preferences: NotificationPreferences | null;
  readonly devices: readonly DeviceOfRecipient[];
  /** Os avisos deste evento que a pessoa já recebeu, para a rodada não tentar de novo. */
  readonly delivered: readonly Pick<Delivery, 'kind' | 'dueAt'>[];
}

export interface ReminderRound {
  /** Relógio do banco, o mesmo que gravou a criação do evento. */
  readonly now: Date;
  readonly recipients: readonly ReminderRecipient[];
}

export interface ReminderCandidates {
  /**
   * Os eventos agendados, nem cancelados nem finalizados, que ainda não começaram e começam dentro
   * de `horizonMs`, com cada membro ativo que tem aparelho inscrito.
   */
  due(horizonMs: number): Promise<ReminderRound>;
}

/** Uma pessoa da escala de um evento por vir, com o que decide os avisos dela (BR60). */
export type RosterNoticeEntry = Omit<RosterNoticeSubject, 'startsAt'> & {
  readonly event: NoticeEvent;
};

export interface RosterNoticeRound {
  /** Relógio do banco, o mesmo que gravou quando a pessoa entrou e quando respondeu. */
  readonly now: Date;
  readonly subjects: readonly RosterNoticeEntry[];
}

export interface NoticeRecipient {
  readonly userId: string;
  readonly preferences: NotificationPreferences | null;
  readonly devices: readonly DeviceOfRecipient[];
}

export interface RosterNoticeSource {
  /**
   * Quem está na escala de um evento agendado que ainda não começou, participa do ministério e
   * pode ter o que avisar. `assignedBy` vem nulo se quem montou já não participa dele.
   */
  subjects(): Promise<RosterNoticeRound>;
  recipients(userIds: readonly string[]): Promise<readonly NoticeRecipient[]>;
}

export interface DeliveryLog {
  /** Grava o envio antes de fazê-lo; `false` se outra rodada ou máquina já o gravou. */
  claim(delivery: Delivery): Promise<boolean>;
}

/** O que a notificação diz: só o título, o dia e a hora do evento e o motivo (BR45). */
export type ReminderNotice =
  | { readonly kind: 'setlist'; readonly event: NoticeEvent }
  | { readonly kind: 'start'; readonly event: NoticeEvent; readonly leadMinutes: number }
  | { readonly kind: RosterNoticeKind; readonly event: NoticeEvent };

/** Contas novas, para quem administra a plataforma: só os nomes abreviados (BR85). */
export interface SignupNotice {
  readonly kind: 'signup';
  readonly names: readonly string[];
}

export type PushNotice = ReminderNotice | SignupNotice;

export interface NoticeEvent {
  readonly id: string;
  readonly title: string;
  readonly startsAt: Date;
  readonly timezone: string;
}

/** `gone`: o token ou o endereço não vale mais, e a inscrição espera o novo. */
export type DeliveryResult = 'sent' | 'gone' | 'failed';

export interface PushChannels {
  /** As plataformas com serviço de push configurado; as demais respondem indisponível. */
  enabled(): readonly PushPlatform[];
  /**
   * A chave pública VAPID, que o navegador usa para se inscrever (base64url, ponto P-256 não
   * comprimido); `null` com o canal do navegador desligado.
   */
  webPushPublicKey(): string | null;
  /**
   * O serviço da plataforma aceita entregar neste endereço. No navegador, só os serviços de push
   * conhecidos e chaves válidas: o servidor faz POST no endereço que a pessoa mandou.
   */
  accepts(address: PushAddress): boolean;
  send(device: DeviceOfRecipient, notice: PushNotice): Promise<DeliveryResult>;
}

/** O que aconteceu com um pedido de inscrição. */
export type SubscriptionResult = 'active' | 'refused' | 'unavailable';

/** Contagens para a operação: só a plataforma e o resultado, nada da pessoa ou do aparelho (BR45). */
export interface PushSubscriptionMetrics {
  subscription(platform: PushPlatform, result: SubscriptionResult): void;
}

export interface SignupNoticeSettingsRepository {
  /** `null` quando a pessoa nunca mudou nada: valem os padrões. */
  find(userId: string): Promise<SignupNoticePreferences | null>;
  save(userId: string, preferences: SignupNoticePreferences): Promise<void>;
}

/** Quem administra a plataforma e quer o aviso. A própria conta e as excluídas nunca contam. */
export interface SignupPushSource {
  /** Quem quer a notificação, com os aparelhos inscritos em sessões ativas. */
  pushRecipients(): Promise<
    readonly { readonly userId: string; readonly devices: readonly DeviceOfRecipient[] }[]
  >;
  /**
   * Os nomes das contas criadas há no máximo `withinMs` de que a pessoa ainda não foi avisada, da
   * mais antiga à mais nova. Grava o aviso ao dá-los: outra rodada ou máquina não os recebe.
   */
  claimNewcomers(recipientId: string, withinMs: number): Promise<readonly string[]>;
  /** Apaga os registros que já não evitam repetição nenhuma. */
  forgetNoticesOlderThan(ageMs: number): Promise<void>;
}

export interface SignupDigestSource {
  emailRecipients(): Promise<readonly { readonly userId: string; readonly email: string }[]>;
  /** Os nomes das contas criadas no dia, no horário de São Paulo. */
  newcomersOn(day: string, exceptUserId: string): Promise<readonly string[]>;
  /** Grava o resumo antes de enviá-lo; `false` se outra rodada ou máquina já o gravou. */
  claimDigest(recipientId: string, day: string): Promise<boolean>;
  /** O envio falhou: a próxima rodada tenta de novo. */
  releaseDigest(recipientId: string, day: string): Promise<void>;
}

export interface SignupDigestMessage {
  readonly to: string;
  /** AAAA-MM-DD. */
  readonly day: string;
  readonly names: readonly string[];
}

export interface SignupDigestMailer {
  sendSignupDigest(message: SignupDigestMessage): Promise<void>;
}
