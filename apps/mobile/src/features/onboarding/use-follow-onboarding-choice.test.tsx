import AsyncStorage from '@react-native-async-storage/async-storage';
import { waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { useFollowOnboardingChoice } from './use-follow-onboarding-choice';

const CHOICE = '@app:onboarding:choice:v1';

function Probe() {
  useFollowOnboardingChoice();
  return null;
}

describe('useFollowOnboardingChoice (BR52)', () => {
  beforeEach(() => AsyncStorage.clear());

  it('takes who chose an invite or a new ministry to join or create one, once', async () => {
    await AsyncStorage.setItem(CHOICE, 'invite');
    await renderApp(<Probe />);

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/join'));
    expect(await AsyncStorage.getItem(CHOICE)).toBeNull();
  });

  it('stays home for who explores alone, or chose nothing', async () => {
    await AsyncStorage.setItem(CHOICE, 'explore');
    await renderApp(<Probe />);

    await waitFor(async () => expect(await AsyncStorage.getItem(CHOICE)).toBeNull());
    expect(router.push).not.toHaveBeenCalled();
  });
});
