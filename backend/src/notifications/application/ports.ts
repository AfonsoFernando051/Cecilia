import type { NotificationPreferences, ReminderKind } from '@missa/domain';

/** Onde o aviso chega. O navegador (Web Push) fica para uma entrega própria (ADR-044). */
export type PushPlatform = 'android' | 'ios';

export interface NotificationPreferencesRepository {
  /** `null` quando a pessoa nunca mudou nada: valem os padrões. */
  find(userId: string): Promise<NotificationPreferences | null>;
  save(userId: string, preferences: NotificationPreferences): Promise<void>;
}

export interface NewPushSubscription {
  readonly id: string;
  readonly userId: string;
  readonly sessionId: string;
  readonly platform: PushPlatform;
  /** O token do FCM ou do APNs; não vai para logs nem métricas (BR45). */
  readonly token: string;
}

export interface PushSubscriptionRepository {
  /**
   * Liga o aparelho à sessão, no lugar do que ela tinha. O mesmo token, numa sessão anterior ou de
   * outra conta, passa para esta: o aparelho é um só.
   */
  register(subscription: NewPushSubscription): Promise<void>;
  /** A sessão tem um aparelho inscrito. */
  hasDevice(sessionId: string): Promise<boolean>;
  removeOfSession(sessionId: string): Promise<void>;
  /** Apaga as inscrições das sessões encerradas ou vencidas: sair desfaz a ativação (BR45). */
  removeOfEndedSessions(): Promise<void>;
  /** O serviço de push disse que o token não vale mais. */
  remove(subscriptionId: string): Promise<void>;
  markUsed(subscriptionId: string): Promise<void>;
}

export interface DeviceOfRecipient {
  readonly id: string;
  readonly platform: PushPlatform;
  readonly token: string;
}

export interface Delivery {
  readonly userId: string;
  readonly eventId: string;
  readonly kind: ReminderKind;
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

export interface DeliveryLog {
  /** Grava o envio antes de fazê-lo; `false` se outra rodada ou máquina já o gravou. */
  claim(delivery: Delivery): Promise<boolean>;
}

/** O que a notificação diz: só o título, o dia e a hora do evento e o motivo (BR45). */
export type ReminderNotice =
  | { readonly kind: 'setlist'; readonly event: NoticeEvent }
  | { readonly kind: 'start'; readonly event: NoticeEvent; readonly leadMinutes: number };

export interface NoticeEvent {
  readonly id: string;
  readonly title: string;
  readonly startsAt: Date;
  readonly timezone: string;
}

/** `gone`: o token não vale mais e a inscrição é apagada. */
export type DeliveryResult = 'sent' | 'gone' | 'failed';

export interface PushChannels {
  /** As plataformas com serviço de push configurado; as demais respondem indisponível. */
  enabled(): readonly PushPlatform[];
  send(device: DeviceOfRecipient, notice: ReminderNotice): Promise<DeliveryResult>;
}
