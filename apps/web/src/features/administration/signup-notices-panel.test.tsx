import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SignupNoticesPanel } from './signup-notices-panel';

const asAdmin = { userId: MOCK_IDS.users.carla };
const push = () => screen.findByRole<HTMLInputElement>('switch', { name: /Notificação/ });
const email = () => screen.findByRole<HTMLInputElement>('switch', { name: /Resumo diário/ });

describe('SignupNoticesPanel (BR85)', () => {
  it('turns each notice off on its own', async () => {
    const { mock } = await renderApp(<SignupNoticesPanel />, asAdmin);
    expect((await push()).checked).toBe(true);

    await userEvent.click(await email());

    await waitFor(async () =>
      expect(await mock.client.admin.signupNotices()).toEqual({ push: true, email: false }),
    );
    expect((await email()).checked).toBe(false);
    expect((await push()).checked).toBe(true);
  });

  it('says that a choice was not saved and shows what is', async () => {
    await renderApp(<SignupNoticesPanel />, {
      ...asAdmin,
      setup: async (mock) => {
        mock.client.admin.changeSignupNotices = () => Promise.reject(new ApiError('server'));
      },
    });

    await userEvent.click(await email());

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível salvar');
    await waitFor(async () => expect((await email()).checked).toBe(true));
  });
});
