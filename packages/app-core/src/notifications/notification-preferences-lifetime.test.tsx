import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { useSession } from '../session/session';
import { switchAccount } from '../session/switch-account';
import { answered, holdSaves, next, withoutEither, withoutSetlist } from '../test/held-saves';
import { renderWrapper, TEST_NOW } from '../test/wrapper';
import { useNotificationPreferences } from './use-notification-preferences';

const { users } = MOCK_IDS;

/** O app aberto, com o Perfil que entra e sai da tela, como na navegação. */
async function openApp() {
  const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
  await mock.controls.signInAs(users.ana);
  const Wrapper = renderWrapper(mock);
  const shown: {
    profile: ReturnType<typeof useNotificationPreferences> | null;
    queryClient: QueryClient | null;
  } = { profile: null, queryClient: null };
  function Profile() {
    const preferences = useNotificationPreferences();
    useEffect(() => {
      shown.profile = preferences;
    });
    return null;
  }
  function App() {
    useSession();
    const queryClient = useQueryClient();
    useEffect(() => {
      shown.queryClient = queryClient;
    });
    return null;
  }
  const view = (profile: boolean) => (
    <Wrapper>
      <App />
      {profile && <Profile />}
    </Wrapper>
  );
  const { rerender } = render(view(true));
  const profile = () => {
    if (!shown.profile) throw new Error('O Perfil não está na tela');
    return shown.profile;
  };
  await waitFor(() => expect(profile().preferences).not.toBeNull());
  return {
    mock,
    profile,
    leaveProfile: () => {
      shown.profile = null;
      rerender(view(false));
    },
    backToProfile: () => rerender(view(true)),
    /** Sai da conta de agora e entra na outra, no mesmo aparelho. */
    signInAs: async (userId: string) => {
      await mock.controls.signInAs(userId);
      const user = await mock.client.session.me();
      act(() => shown.queryClient && switchAccount(shown.queryClient, user));
    },
  };
}

describe('a choice on its way when the screen changes (DEM-096)', () => {
  it('is still shown, and still first in line, after leaving the Profile and coming back', async () => {
    const { mock, profile, leaveProfile, backToProfile } = await openApp();
    const held = holdSaves(mock);
    act(() => profile().change(withoutSetlist));
    await waitFor(() => expect(held).toHaveLength(1));
    leaveProfile();

    backToProfile();

    await waitFor(() => expect(profile().saveStatus).toBe('saving'));
    expect(profile().preferences).toEqual(withoutSetlist);
    act(() => profile().change(withoutEither));
    await waitFor(() => expect(profile().preferences).toEqual(withoutEither));
    expect(held).toHaveLength(1);
    await next(held, answered);
    await next(held, answered);
    await waitFor(() => expect(profile().saveStatus).toBe('saved'));
    expect(await mock.client.notifications.preferences()).toEqual(withoutEither);
  });

  it('never reaches the next account of the device', async () => {
    const { mock, profile, signInAs } = await openApp();
    const held = holdSaves(mock);
    act(() => profile().change(withoutSetlist));
    await waitFor(() => expect(held).toHaveLength(1));
    act(() => profile().change(withoutEither));

    await signInAs(users.bruno);

    await waitFor(() => expect(profile().preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES));
    expect(profile().saveStatus).toBe('idle');
    // A resposta atrasada de Ana não vira a escolha de Bruno, e a segunda dela não sai.
    const [late] = held.splice(0);
    await act(async () => late?.accepted());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
    expect(held).toEqual([]);
    expect(profile().preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(await mock.client.notifications.preferences()).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });
});
