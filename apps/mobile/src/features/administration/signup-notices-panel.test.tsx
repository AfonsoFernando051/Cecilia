import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { SignupNoticesPanel } from './signup-notices-panel';

it('turns the daily e-mail off and keeps the notification (BR85)', async () => {
  const { mock } = await renderApp(<SignupNoticesPanel />, { userId: MOCK_IDS.users.carla });

  await fireEvent(
    await screen.findByRole('switch', { name: 'Resumo diário por e-mail' }),
    'valueChange',
    false,
  );

  await waitFor(async () =>
    expect(await mock.client.admin.signupNotices()).toEqual({ push: true, email: false }),
  );
});
