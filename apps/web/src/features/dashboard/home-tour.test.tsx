import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { AppShell } from '../shell/app-shell';
import { DashboardScreen } from './dashboard-screen';
import { homeTourSteps } from './home-tour-steps';

const legacy = '@app:onboarding:home:v1';
/** O tour é de cada conta: num navegador compartilhado, a conta nova também o vê. */
const key = `${legacy}:${MOCK_IDS.users.ana}`;
const home = () =>
  renderApp(
    <AppShell>
      <DashboardScreen />
    </AppShell>,
  );

it('starts a new version, persists skip and allows replay in both directions', async () => {
  const user = userEvent.setup();
  localStorage.setItem('@app:onboarding:home:v0', 'seen');
  await renderApp(
    <AppShell>
      <DashboardScreen />
    </AppShell>,
  );
  const click = async (name: string) => user.click(await screen.findByRole('button', { name }));
  expect(await screen.findByText('Passo 1 de 12')).toBeTruthy();
  expect(localStorage.getItem(key)).toBeNull();
  await click('Pular');
  expect(localStorage.getItem(key)).toBe('seen');
  await click('Rever tour');
  await click('Começar');
  expect(screen.getByText('Passo 2 de 12')).toBeTruthy();
  await click('Voltar');
  expect(document.activeElement === screen.getByRole('button', { name: 'Começar' })).toBe(true);
});

const toTheEnd = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Começar' }));
  for (let step = 2; step < 12; step += 1)
    await user.click(screen.getByRole('button', { name: 'Próximo' }));
};

it('presents each section and ends with ways to start', async () => {
  const user = userEvent.setup();
  await home();
  await user.click(await screen.findByRole('button', { name: 'Começar' }));
  const titles: string[] = [];
  for (let step = 2; step < 12; step += 1) {
    titles.push(within(screen.getByRole('dialog')).getByRole('heading').textContent);
    await user.click(screen.getByRole('button', { name: 'Próximo' }));
  }

  expect(titles).toEqual([
    'Escolha onde você está',
    'Eventos e repertório',
    'Calendário litúrgico',
    'Biblioteca de cifras',
    'As suas playlists',
    'Toque sem internet',
    'Afinador e metrônomo',
    'Treino vocal',
    'O seu ministério',
    'Do seu jeito',
  ]);
  const links = within(screen.getByRole('dialog')).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/events/new',
    '/songs',
    '/ministries/join',
  ]);
  await user.click(screen.getByRole('button', { name: 'Concluir' }));
  expect(screen.queryByText('Passo 12 de 12')).toBeNull();
  expect(localStorage.getItem(key)).toBe('seen');
});

it('does not offer to create an event to who cannot', async () => {
  await renderApp(
    <AppShell>
      <DashboardScreen />
    </AppShell>,
    { userId: MOCK_IDS.users.bruno },
  );
  await toTheEnd(userEvent.setup());

  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.queryByRole('link', { name: 'Criar evento' })).toBeNull();
  expect(dialog.getByRole('link', { name: 'Buscar músicas' })).toBeTruthy();
});

it('highlights a control of the page in every step between the first and the last', async () => {
  await home();
  await screen.findByRole('button', { name: 'Começar' });
  const steps = homeTourSteps({
    features: { catalog: true, liturgy: true, downloads: true },
    tuner: true,
  });

  for (const { name, target } of steps.slice(1, -1))
    expect(target && document.querySelector(target), name).toBeTruthy();
});

it('keeps replay usable when browser storage is blocked', async () => {
  const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation((name) => {
    if (name.startsWith(legacy)) throw new Error('blocked');
    return null;
  });
  try {
    await renderApp(
      <AppShell>
        <DashboardScreen />
      </AppShell>,
    );
    const replay = await screen.findByRole('button', { name: 'Rever tour' });
    expect(screen.queryByText('Passo 1 de 12')).toBeNull();
    await userEvent.click(replay);
    expect(screen.getByText('Passo 1 de 12')).toBeTruthy();
  } finally {
    read.mockRestore();
  }
});

it('shows the tour to another account on the same browser', async () => {
  localStorage.setItem(key, 'seen');
  await renderApp(
    <AppShell>
      <DashboardScreen />
    </AppShell>,
    { userId: MOCK_IDS.users.bruno },
  );

  expect(await screen.findByText('Passo 1 de 12')).toBeTruthy();
});

it('keeps the tour seen by whoever used this browser before tours were per account', async () => {
  localStorage.setItem(legacy, 'seen');
  await home();

  expect(await screen.findByRole('button', { name: 'Rever tour' })).toBeTruthy();
  expect(screen.queryByText('Passo 1 de 12')).toBeNull();
  // A marca antiga passa para a primeira conta que abre o Início, e só para ela.
  expect(localStorage.getItem(key)).toBe('seen');
  expect(localStorage.getItem(legacy)).toBeNull();
});
