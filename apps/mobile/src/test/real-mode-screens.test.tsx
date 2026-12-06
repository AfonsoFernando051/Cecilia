/** Telas já ligadas à API: o que ainda não está ligado some, sem erro nem dado fictício. */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { EventFormScreen } from '../features/events/event-form-screen';
import { EventScreen } from '../features/events/event-screen';
import { HomeScreen } from '../features/home/home-screen';
import { MinistryScreen } from '../features/ministry/ministry-screen';
import { OnboardingScreen } from '../features/onboarding/onboarding-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { account, renderRealApp } from './render-real-app';
import { router } from './router-mock';

const NOT_YET = /Repertório, cifras e calendário ainda não estão disponíveis/;
const button = (name: string | RegExp) => screen.queryByRole('button', { name });
const failure = () => screen.queryByText(/Ainda não disponível|Algo deu errado/);

describe('home in real mode', () => {
  it('shows the events without shortcuts to areas not connected', async () => {
    await renderRealApp(<HomeScreen />);

    expect(await screen.findByLabelText(/^Missa da API,/)).toBeTruthy();
    expect(button('Nova missa')).toBeTruthy();
    expect(button('Calendário litúrgico')).toBeNull();
    expect(button('Downloads')).toBeNull();
  });
});

describe('event in real mode', () => {
  it('shows what the API has and says what is not available yet', async () => {
    await renderRealApp(<EventScreen eventId="e1" />);

    expect(await screen.findByText('Missa da API')).toBeTruthy();
    expect(screen.getByText('Matriz da API')).toBeTruthy();
    expect(screen.getByText(NOT_YET)).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Editar evento' })).toBeTruthy();
    expect(button('Abrir modo músico')).toBeNull();
    expect(failure()).toBeNull();
  });

  it('cancels the event through the API', async () => {
    const { session } = await renderRealApp(<EventScreen eventId="e1" />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar evento' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Confirmar cancelamento' }));

    await waitFor(() =>
      expect(session.send).toHaveBeenCalledWith('/events/e1/cancel', { method: 'POST' }),
    );
    expect(await screen.findByText('Cancelado')).toBeTruthy();
  });

  it('is created without asking the liturgical calendar', async () => {
    const { session } = await renderRealApp(<EventFormScreen />);

    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Missa');
    await fireEvent.changeText(screen.getByLabelText('Data (DD/MM/AAAA)'), '10012027');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Matriz');
    expect(screen.queryByText('Dia litúrgico')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/events/e1'));
    expect(session.send).toHaveBeenCalledWith(
      '/ministries/m1/events',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});

describe('ministry in real mode', () => {
  it('manages the real ministry without demonstration labels', async () => {
    await renderRealApp(<MinistryScreen />);

    expect(await screen.findByText('Convites')).toBeTruthy();
    expect(screen.queryByText(/Simulado/)).toBeNull();
  });

  it('does not suggest the invitation code of the demonstration', async () => {
    await renderRealApp(<OnboardingScreen />);

    expect(await screen.findByLabelText('Código do convite')).toBeTruthy();
    expect(screen.queryByText(/invitation-pending/)).toBeNull();
  });
});

describe('profile in real mode', () => {
  it('offers only what is connected, with no word about a prototype', async () => {
    await renderRealApp(<ProfileScreen />, { me: async () => ({ ...account, isModerator: true }) });

    expect(await screen.findByText('Coro real · Coordenação')).toBeTruthy();
    for (const name of ['Calendário', 'Downloads', 'Planos', 'Moderação']) {
      expect(button(name)).toBeNull();
    }
    expect(screen.queryByText(/protótipo/i)).toBeNull();
    expect(screen.queryByText('Ferramentas do protótipo')).toBeNull();
    expect(screen.queryByText('Mostrar acordes no modo músico')).toBeNull();
    expect(screen.getByText(/exclusão de conta ainda não está disponível/)).toBeTruthy();
  });
});
