import { useActiveMinistry, useSession } from '@missa/app-core';
import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { PrototypeTools } from './prototype-tools';

/** Parte da tela que continua montada enquanto a conta muda. */
function Probe() {
  const { user } = useSession();
  const { ministries } = useActiveMinistry();
  return (
    <p data-testid="probe">
      {user?.displayName} · {ministries.length} ministérios
    </p>
  );
}

describe('PrototypeTools account switch', () => {
  it('leaves nothing of the previous account on screen and closes the panel', async () => {
    const user = userEvent.setup();
    await renderApp(
      <>
        <Probe />
        <PrototypeTools />
      </>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('probe').textContent).toBe('Ana Ribeiro · 3 ministérios'),
    );

    await user.click(screen.getByRole('button', { name: 'Ferramentas do protótipo' }));
    await user.selectOptions(screen.getByLabelText('Conta em uso'), MOCK_IDS.users.bruno);

    await waitFor(() =>
      expect(screen.getByTestId('probe').textContent).toBe('Bruno Lima · 2 ministérios'),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('drops the account data when the demo data is restored', async () => {
    const user = userEvent.setup();
    await renderApp(
      <>
        <Probe />
        <PrototypeTools />
      </>,
    );
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toContain('Ana Ribeiro'));

    await user.click(screen.getByRole('button', { name: 'Ferramentas do protótipo' }));
    await user.click(screen.getByRole('button', { name: 'Restaurar dados fictícios' }));

    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe(' · 0 ministérios'));
    expect(router.replace).toHaveBeenCalledWith('/sign-in');
  });
});
