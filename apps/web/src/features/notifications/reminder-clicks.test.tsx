import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeApi } from '../../test/fake-api';
import { browserSubscription, fakePushDevice } from '../../test/fake-push-device';
import { router } from '../../test/next-navigation';
import { renderRealApp } from '../../test/render-real-app';
import { ReminderClicks } from './reminder-clicks';

const ACTIVE = { 'GET /push/subscriptions/current': { status: 200, body: { active: true } } };

describe('ReminderClicks (BR45)', () => {
  it('opens, inside the app, the event of the notification that was clicked', async () => {
    const { device, click } = fakePushDevice();
    renderRealApp(<ReminderClicks />, {}, { pushDevice: device });

    act(() => click('e1'));

    expect(router.push).toHaveBeenCalledWith('/events/e1');
  });

  it('renews the browser that is active in this session, without asking for the permission', async () => {
    const { device } = fakePushDevice();
    const send = fakeApi(ACTIVE);
    renderRealApp(<ReminderClicks />, { send }, { pushDevice: device });

    await waitFor(() =>
      expect(send).toHaveBeenCalledWith('/push/subscriptions/current', {
        method: 'PUT',
        body: browserSubscription,
      }),
    );
    expect(device.register).not.toHaveBeenCalled();
  });

  it('does nothing in a browser that is not active', async () => {
    const { device } = fakePushDevice();
    const send = fakeApi();
    renderRealApp(<ReminderClicks />, { send }, { pushDevice: device });

    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(device.currentSubscription).not.toHaveBeenCalled();
  });
});
