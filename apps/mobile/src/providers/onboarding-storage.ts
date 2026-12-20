import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnboardingChoice, type OnboardingChoice } from '@missa/domain';

/** A apresentação vista e a escolha de como começar, neste aparelho (BR52). */
const SEEN_KEY = '@app:onboarding:welcome:v1';
const CHOICE_KEY = '@app:onboarding:choice:v1';
const SEEN = 'seen';

export const onboardingStorage = {
  async hasSeen() {
    return (await AsyncStorage.getItem(SEEN_KEY)) === SEEN;
  },
  markSeen: () => AsyncStorage.setItem(SEEN_KEY, SEEN),
  saveChoice: (choice: OnboardingChoice) => AsyncStorage.setItem(CHOICE_KEY, choice),
  /** A escolha vale uma vez: lida, sai do aparelho. */
  async takeChoice(): Promise<OnboardingChoice | null> {
    const stored = await AsyncStorage.getItem(CHOICE_KEY);
    if (stored !== null) await AsyncStorage.removeItem(CHOICE_KEY);
    return isOnboardingChoice(stored) ? stored : null;
  },
};
