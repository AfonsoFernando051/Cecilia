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
    @Body({ schema: preferencesSchema }) { roster, ...others }: PreferencesBody,
  ) {
    return this.settings.change(user.id, { ...others, ...(roster ? { roster } : {}) });
  }

  /**
   * Os canais ligados, para o app saber se oferece "Ativar neste aparelho", e a chave pública
   * VAPID, com que o navegador se inscreve.
   */
  @Get('push/config')
  config() {
    return this.devices.config();
  }

  /**
   * Ativa os avisos no aparelho ou navegador desta sessão. Os apps anteriores ao Web Push também
   * renovam por aqui.
   */
  @Post('push/subscriptions')
  @HttpCode(204)
  subscribe(
    @CurrentUser() user: User,
    @CurrentSession() sessionId: string,
    @Body({ schema: subscriptionSchema }) subscription: SubscriptionBody,
  ) {
    return this.devices.subscribe({ userId: user.id, sessionId, ...subscription });
  }

  /** Se o aparelho desta sessão recebe os avisos, para o Perfil mostrar o estado certo. */
  @Get('push/subscriptions/current')
  @Header('Cache-Control', 'no-store')
  current(@CurrentSession() sessionId: string) {
    return this.devices.current(sessionId);
  }

  /**
   * O endereço novo do aparelho ou navegador já ativado nesta sessão. Se a pessoa o desativou
   * nesse meio-tempo, nada muda, e a resposta o diz.
   */
  @Put('push/subscriptions/current')
  @Header('Cache-Control', 'no-store')
  renew(
    @CurrentUser() user: User,
    @CurrentSession() sessionId: string,
    @Body({ schema: subscriptionSchema }) subscription: SubscriptionBody,
  ) {
    return this.devices.renew({ userId: user.id, sessionId, ...subscription });
  }

  @Delete('push/subscriptions/current')
  @HttpCode(204)
  unsubscribe(@CurrentSession() sessionId: string) {
    return this.devices.unsubscribe(sessionId);
  }
}
