import { interfaceMessages } from '@missa/i18n';
import { Logger, Module } from '@nestjs/common';
import { API_CONFIG } from '../config';
import type { ApplicationConfig, WebPushSettings } from '../config';
import { Database, DatabaseModule } from '../database/database';
import { IdentityModule, MAILER } from '../identity';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { Metrics, ObservabilityModule } from '../observability';
import { NotificationsController } from './api/notifications.controller';
import { SignupNoticesController } from './api/signup-notices.controller';
import { NotificationSettings } from './application/notification-settings';
import { PushSubscriptions } from './application/push-subscriptions';
import { ReminderDispatch } from './application/reminder-dispatch';
import { RosterNotices } from './application/roster-notices';
import type { SignupDigestMailer } from './application/ports';
import { SignupDigest } from './application/signup-digest';
import { SignupNoticeSettings } from './application/signup-notice-settings';
import { SignupNotices } from './application/signup-notices';
import { ConfiguredPushChannels } from './infrastructure/configured-push-channels';
import { FcmPushSender } from './infrastructure/fcm-push-sender';
import { PostgresDeliveryLog } from './infrastructure/postgres-delivery-log';
import { PostgresNotificationPreferences } from './infrastructure/postgres-notification-preferences';
import { PostgresPushSubscriptions } from './infrastructure/postgres-push-subscriptions';
import { PostgresReminderCandidates } from './infrastructure/postgres-reminder-candidates';
import { PostgresRosterNotices } from './infrastructure/postgres-roster-notices';
import { PostgresSignupNotices } from './infrastructure/postgres-signup-notices';
import { ReminderSchedule } from './infrastructure/reminder-schedule';
import { SignupDigestSchedule } from './infrastructure/signup-digest-schedule';
import { WebPushSender } from './infrastructure/web-push-sender';
import { knownWebPushServices, webPushServicesAt } from './infrastructure/web-push-services';

/** O Web Push, com a lista de serviços de produção; só um teste dá a origem de um local. */
function webPushSenderOf({ serviceOrigins, ...vapid }: WebPushSettings) {
  const logger = new Logger(WebPushSender.name);
  return new WebPushSender({
    vapid,
    texts: interfaceMessages,
    services: serviceOrigins ? webPushServicesAt(serviceOrigins) : knownWebPushServices,
    log: (message) => logger.warn(message),
  });
}

const ROSTER_NOTICE_SCHEDULE = Symbol('RosterNoticeSchedule');
const SIGNUP_NOTICE_SCHEDULE = Symbol('SignupNoticeSchedule');

/** Composição dos avisos por push: liga as portas aos adaptadores (ADR-018, ADR-044). */
@Module({
  imports: [DatabaseModule, IdentityModule, KernelModule, ObservabilityModule],
  controllers: [NotificationsController, SignupNoticesController],
  providers: [
    PostgresNotificationPreferences,
    PostgresPushSubscriptions,
    PostgresReminderCandidates,
    PostgresRosterNotices,
    PostgresDeliveryLog,
    PostgresSignupNotices,
    {
      provide: ConfiguredPushChannels,
      inject: [API_CONFIG],
      useFactory: ({ push }: ApplicationConfig) =>
        new ConfiguredPushChannels({
          ...(push?.fcm && {
            android: new FcmPushSender({ account: push.fcm, texts: interfaceMessages }),
          }),
          ...(push?.webPush && { web: webPushSenderOf(push.webPush) }),
        }),
    },
    {
      provide: NotificationSettings,
      inject: [PostgresNotificationPreferences],
      useFactory: (preferences: PostgresNotificationPreferences) =>
        new NotificationSettings(preferences),
    },
    {
      provide: PushSubscriptions,
      inject: [PostgresPushSubscriptions, ConfiguredPushChannels, RandomIds, Database, Metrics],
      useFactory: (
        subscriptions: PostgresPushSubscriptions,
        channels: ConfiguredPushChannels,
        ids: RandomIds,
        transactions: Database,
        metrics: Metrics,
      ) =>
        new PushSubscriptions({
          subscriptions,
          channels,
          ids,
          transactions,
          metrics: {
            subscription: (platform, result) => metrics.pushSubscription(platform, result),
          },
        }),
    },
    {
      provide: ReminderDispatch,
      inject: [
        PostgresReminderCandidates,
        PostgresPushSubscriptions,
        PostgresDeliveryLog,
        ConfiguredPushChannels,
      ],
      useFactory: (
        candidates: PostgresReminderCandidates,
        subscriptions: PostgresPushSubscriptions,
        deliveries: PostgresDeliveryLog,
        channels: ConfiguredPushChannels,
      ) => new ReminderDispatch({ candidates, subscriptions, deliveries, channels }),
    },
    {
      provide: ReminderSchedule,
      inject: [ReminderDispatch, Metrics],
      useFactory: (dispatch: ReminderDispatch, metrics: Metrics) =>
        new ReminderSchedule(dispatch, metrics),
    },
    {
      provide: RosterNotices,
      inject: [
        PostgresRosterNotices,
        PostgresPushSubscriptions,
        PostgresDeliveryLog,
        ConfiguredPushChannels,
      ],
      useFactory: (
        source: PostgresRosterNotices,
        subscriptions: PostgresPushSubscriptions,
        deliveries: PostgresDeliveryLog,
        channels: ConfiguredPushChannels,
      ) => new RosterNotices({ source, subscriptions, deliveries, channels }),
    },
    {
      // Uma rotina à parte: uma falha nos avisos da escala não segura os lembretes.
      provide: ROSTER_NOTICE_SCHEDULE,
      inject: [RosterNotices, Metrics],
      useFactory: (notices: RosterNotices, metrics: Metrics) =>
        new ReminderSchedule(notices, metrics, 'roster_notices'),
    },
    {
      provide: SignupNoticeSettings,
      inject: [PostgresSignupNotices],
      useFactory: (settings: PostgresSignupNotices) => new SignupNoticeSettings(settings),
    },
    {
      provide: SignupNotices,
      inject: [PostgresSignupNotices, PostgresPushSubscriptions, ConfiguredPushChannels],
      useFactory: (
        source: PostgresSignupNotices,
        subscriptions: PostgresPushSubscriptions,
        channels: ConfiguredPushChannels,
      ) => new SignupNotices({ source, subscriptions, channels }),
    },
    {
      provide: SIGNUP_NOTICE_SCHEDULE,
      inject: [SignupNotices, Metrics],
      useFactory: (notices: SignupNotices, metrics: Metrics) =>
        new ReminderSchedule(notices, metrics, 'signup_notices'),
    },
    {
      provide: SignupDigest,
      inject: [PostgresSignupNotices, MAILER, SystemClock],
      useFactory: (source: PostgresSignupNotices, mailer: SignupDigestMailer, clock: SystemClock) =>
        new SignupDigest({ source, mailer, clock }),
    },
    {
      provide: SignupDigestSchedule,
      inject: [SignupDigest, Metrics],
      useFactory: (digest: SignupDigest, metrics: Metrics) =>
        new SignupDigestSchedule(digest, metrics),
    },
  ],
  exports: [ReminderDispatch, RosterNotices, SignupDigest, SignupNotices],
})
export class NotificationsModule {}
