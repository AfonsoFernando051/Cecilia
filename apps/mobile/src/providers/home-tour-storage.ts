import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * O tour do Início visto, por conta e neste aparelho: num aparelho compartilhado, a conta nova
 * também o vê. Antes era um só por aparelho; essa marca passa para a primeira conta que abrir o
 * Início e deixa de existir.
 */
const LEGACY_KEY = '@app:onboarding:home:v1';
const SEEN = 'seen';
const keyOf = (accountId: string) => `${LEGACY_KEY}:${accountId}`;

export const homeTourStorage = {
  async hasSeen(accountId: string) {
    if ((await AsyncStorage.getItem(keyOf(accountId))) === SEEN) return true;
    if ((await AsyncStorage.getItem(LEGACY_KEY)) !== SEEN) return false;
    await AsyncStorage.setItem(keyOf(accountId), SEEN);
    await AsyncStorage.removeItem(LEGACY_KEY);
    return true;
  },
  markSeen: (accountId: string) => AsyncStorage.setItem(keyOf(accountId), SEEN),
};
