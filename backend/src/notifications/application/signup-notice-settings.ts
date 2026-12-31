import { DEFAULT_SIGNUP_NOTICE_PREFERENCES, type SignupNoticePreferences } from '@missa/domain';
import type { SignupNoticeSettingsRepository } from './ports';

/** Por onde cada pessoa que administra a plataforma sabe das contas novas (BR85). */
export class SignupNoticeSettings {
  constructor(private readonly settings: SignupNoticeSettingsRepository) {}

  async of(userId: string): Promise<SignupNoticePreferences> {
    return (await this.settings.find(userId)) ?? DEFAULT_SIGNUP_NOTICE_PREFERENCES;
  }

  async change(
    userId: string,
    preferences: SignupNoticePreferences,
  ): Promise<SignupNoticePreferences> {
    await this.settings.save(userId, preferences);
    return preferences;
  }
}
