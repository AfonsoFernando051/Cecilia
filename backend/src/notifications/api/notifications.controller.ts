import type { User } from '@missa/domain';
import { Body, Controller, Delete, Get, Header, HttpCode, Inject, Post, Put } from '@nestjs/common';
import { CurrentSession, CurrentUser } from '../../identity';
import { NotificationSettings } from '../application/notification-settings';
import { PushSubscriptions } from '../application/push-subscriptions';
import { preferencesSchema, subscriptionSchema } from './notification-schemas';
import type { PreferencesBody, SubscriptionBody } from './notification-schemas';

/** Os avisos por notificação push (ADR-044). */
@Controller()
export class NotificationsController {
  constructor(
    @Inject(NotificationSettings) private readonly settings: NotificationSettings,
    @Inject(PushSubscriptions) private readonly devices: PushSubscriptions,
  ) {}

  @Get('me/notification-preferences')
  @Header('Cache-Control', 'no-store')
  preferences(@CurrentUser() user: User) {
    return this.settings.of(user.id);
  }

  @Put('me/notification-preferences')
  @Header('Cache-Control', 'no-store')
  changePreferences(
    @CurrentUser() user: User,
    @Body({ schema: preferencesSchema }) preferences: PreferencesBody,
  ) {
    return this.settings.change(user.id, preferences);
  }

  /** Os canais ligados, para o app saber se oferece "Ativar neste aparelho". */
  @Get('push/config')
  config() {
    return this.devices.config();
  }

  /** Ativa os avisos no aparelho desta sessão, ou renova o token dele. */
  @Post('push/subscriptions')
  @HttpCode(204)
  subscribe(
    @CurrentUser() user: User,
    @CurrentSession() sessionId: string,
    @Body({ schema: subscriptionSchema }) { platform, token }: SubscriptionBody,
  ) {
    return this.devices.subscribe({ userId: user.id, sessionId, platform, token });
  }

  /** Se o aparelho desta sessão recebe os avisos, para o Perfil mostrar o estado certo. */
  @Get('push/subscriptions/current')
  @Header('Cache-Control', 'no-store')
  current(@CurrentSession() sessionId: string) {
    return this.devices.current(sessionId);
  }

  @Delete('push/subscriptions/current')
  @HttpCode(204)
  unsubscribe(@CurrentSession() sessionId: string) {
    return this.devices.unsubscribe(sessionId);
  }
}
