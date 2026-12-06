/** Telas já ligadas à API: o que ainda não está ligado some, sem erro nem dado fictício. */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DashboardScreen } from '../features/dashboard/dashboard-screen';
import { EventFormScreen } from '../features/events/event-form-screen';
import { EventScreen } from '../features/events/event-screen';
import { MinistryScreen } from '../features/ministries/ministry-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { fakeApi } from './fake-api';
import { router } from './next-navigation';
import { account, renderRealApp } from './render-real-app';

const NOT_YET = /Repertório, cifras e calendário ainda não estão disponíveis/;
const link = (name: string | RegExp) => screen.queryByRole('link', { name });
const failure = () => screen.queryByText(/Ainda não disponível|Algo deu errado/);

describe('dashboard in real mode', () => {
  it('shows the events without shortcuts to areas not connected', async () => {
    renderRealApp(<DashboardScreen />);

    expect(await screen.findByRole('link', { name: /Missa da API/ })).toBeTruthy();
    expect(link('Nova missa')).toBeTruthy();
    for (const name of [
      'Contribuir com cifra',
      'Calendário litúrgico',
      'Buscar músicas',
      'Downloads',
    ]) {
      expect(link(name)).toBeNull();
    }
    expect(screen.queryByText('Atalhos')).toBeNull();
  });
});

describe('dashboard without events in real mode', () => {
  it('does not promise a setlist, which is not connected yet', async () => {
    renderRealApp(<DashboardScreen />, {
      send: fakeApi({ 'GET /ministries/m1/events': { status: 200, body: [] } }),
    });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
    expect(screen.getByText('Crie a próxima missa ou ensaio.')).toBeTruthy();
    expect(screen.queryByText(/repertório/)).toBeNull();
  });
});

describe('event in real mode', () => {
  it('shows what the API has and says what is not available yet', async () => {
    renderRealApp(<EventScreen eventId="e1" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Missa da API' })).toBeTruthy();
    expect(screen.getByText('Matriz da API')).toBeTruthy();
    expect(screen.getByText(NOT_YET)).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Editar evento' })).toBeTruthy();
    expect(link('Abrir modo músico')).toBeNull();
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull();
    expect(failure()).toBeNull();
  });

  it('cancels the event through the API', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<EventScreen eventId="e1" />);

    await user.click(await screen.findByRole('button', { name: 'Cancelar evento' }));
    expect(screen.queryByText(/protótipo/i)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));

    await waitFor(() =>
      expect(session.send).toHaveBeenCalledWith('/events/e1/cancel', { method: 'POST' }),
    );
    expect(await screen.findByText('Cancelado')).toBeTruthy();
  });

  it('is created without asking the liturgical calendar', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<EventFormScreen />);

    await user.type(await screen.findByLabelText('Título'), 'Missa');
    await user.type(screen.getByLabelText('Data'), '2027-01-10');
    await user.type(screen.getByRole('combobox', { name: 'Local' }), 'Matriz');
    expect(screen.queryByRole('heading', { name: 'Dia litúrgico' })).toBeNull();
    expect(screen.queryByText(/modelo de momentos/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/events/e1'));
    expect(session.send).toHaveBeenCalledWith(
      '/ministries/m1/events',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});

describe('ministry in real mode', () => {
  it('manages the real ministry without demonstration labels', async () => {
    renderRealApp(<MinistryScreen ministryId="m1" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Coro real' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Convites/ })).toBeTruthy();
    expect(screen.queryByText(/Simulado|Mock/)).toBeNull();
  });
});

describe('profile in real mode', () => {
  it('offers only what is connected, with no word about a prototype', async () => {
    renderRealApp(<ProfileScreen />, { me: async () => ({ ...account, isModerator: true }) });

    expect(await screen.findByText('Coro real · Coordenação')).toBeTruthy();
    for (const name of ['Calendário', 'Downloads', 'Planos', 'Moderação']) {
      expect(link(name)).toBeNull();
    }
    expect(screen.queryByRole('navigation', { name: 'Mais seções' })).toBeNull();
    expect(screen.queryByText(/protótipo/i)).toBeNull();
    expect(screen.getByText(/exclusão de conta ainda não está disponível/)).toBeTruthy();
    expect(screen.queryByText('Mostrar acordes no modo músico')).toBeNull();
  });
});
