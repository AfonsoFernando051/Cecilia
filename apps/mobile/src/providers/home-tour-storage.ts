import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = '@app:onboarding:home:v1';
const SEEN = 'seen';

export const homeTourStorage = {
  async hasSeen() {
    return (await AsyncStorage.getItem(KEY)) === SEEN;
  },
  markSeen: () => AsyncStorage.setItem(KEY, SEEN),
};
