import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@missa/domain';
import type { NotificationPreferencesRepository } from './ports';

/** Um app anterior à escala não manda a escolha dela, que então fica como está (BR60). */
export type ChosenPreferences = Omit<NotificationPreferences, 'roster'> &
  Partial<Pick<NotificationPreferences, 'roster'>>;

/** Quando cada aviso sai, escolhido no Perfil para a conta inteira (BR44). */
export class NotificationSettings {
  constructor(private readonly preferences: NotificationPreferencesRepository) {}

  async of(userId: string): Promise<NotificationPreferences> {
    return (await this.preferences.find(userId)) ?? DEFAULT_NOTIFICATION_PREFERENCES;
  }

  async change(
    userId: string,
    { roster, ...others }: ChosenPreferences,
  ): Promise<NotificationPreferences> {
    const preferences = { ...others, roster: roster ?? (await this.of(userId)).roster };
    await this.preferences.save(userId, preferences);
    return preferences;
  }
}
