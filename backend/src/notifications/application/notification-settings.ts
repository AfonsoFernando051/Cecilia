import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@missa/domain';
import type { NotificationPreferencesRepository } from './ports';

/** Quando cada aviso sai, escolhido no Perfil para a conta inteira (BR44). */
export class NotificationSettings {
  constructor(private readonly preferences: NotificationPreferencesRepository) {}

  async of(userId: string): Promise<NotificationPreferences> {
    return (await this.preferences.find(userId)) ?? DEFAULT_NOTIFICATION_PREFERENCES;
  }

  async change(
    userId: string,
    preferences: NotificationPreferences,
  ): Promise<NotificationPreferences> {
    await this.preferences.save(userId, preferences);
    return preferences;
  }
}
