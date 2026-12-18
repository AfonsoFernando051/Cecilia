import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { AppShell } from '../shell/app-shell';
import { DashboardScreen } from './dashboard-screen';

const key = '@app:onboarding:home:v1';

it('starts a new version, persists skip and allows replay in both directions', async () => {
  const user = userEvent.setup();
  localStorage.setItem('@app:onboarding:home:v0', 'seen');
  await renderApp(
    <AppShell>
      <DashboardScreen />
    </AppShell>,
  );
  const click = async (name: string) => user.click(await screen.findByRole('button', { name }));
  expect(await screen.findByText('Passo 1 de 2')).toBeTruthy();
  expect(localStorage.getItem(key)).toBeNull();
  await click('Pular');
  expect(localStorage.getItem(key)).toBe('seen');
  await click('Rever tour');
  await click('Próximo');
  expect(screen.getByText('Passo 2 de 2')).toBeTruthy();
  await click('Voltar');
  expect(document.activeElement === screen.getByRole('button', { name: 'Próximo' })).toBe(true);
  await click('Próximo');
  await click('Concluir');
  expect(screen.queryByText('Passo 2 de 2')).toBeNull();
});

it('keeps replay usable when browser storage is blocked', async () => {
  const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation((name) => {
    if (name === key) throw new Error('blocked');
    return null;
  });
  try {
    await renderApp(
      <AppShell>
        <DashboardScreen />
      </AppShell>,
    );
    const replay = await screen.findByRole('button', { name: 'Rever tour' });
    expect(screen.queryByText('Passo 1 de 2')).toBeNull();
    await userEvent.click(replay);
    expect(screen.getByText('Passo 1 de 2')).toBeTruthy();
  } finally {
    read.mockRestore();
  }
});
