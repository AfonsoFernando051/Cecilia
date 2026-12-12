import { themes } from '@missa/design-tokens';
import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { HomeScreen } from './home-screen';

describe('HomeScreen', () => {
  it('greets the user and lists the next events', async () => {
    await renderApp(<HomeScreen />);

    expect(await screen.findByText('Olá, Ana')).toBeTruthy();
    await fireEvent.press(await screen.findByLabelText(/^Ensaio geral,/));
    expect(router.push).toHaveBeenCalledWith(`/events/${MOCK_IDS.events.rehearsal}`);
    expect(screen.queryByLabelText(/^Missa da noite,/)).toBeNull();
  });

  it('identifies the group only by the ministry', async () => {
    await renderApp(<HomeScreen />);

    await screen.findByLabelText(/^Ensaio geral,/);
    expect(screen.queryByText(/Comunidade/)).toBeNull();
  });

  it('offers to create a mass only to those who can', async () => {
    await renderApp(<HomeScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Novo evento' }));
    expect(router.push).toHaveBeenCalledWith('/events/new');
  });

  it('hides creation from musicians', async () => {
    await renderApp(<HomeScreen />, { userId: MOCK_IDS.users.bruno });

    await screen.findByLabelText(/^Ensaio geral,/);
    expect(screen.queryByRole('button', { name: 'Novo evento' })).toBeNull();
  });

  it('switches the active ministry', async () => {
    await renderApp(<HomeScreen />);
    await screen.findByLabelText(/^Ensaio geral,/);

    await fireEvent.press(screen.getByLabelText(/^Ministério em uso:/));
    await fireEvent.press(screen.getByText('Coral Jovem Exemplo'));

    expect(await screen.findByLabelText(/^Missa jovem,/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Ensaio geral,/)).toBeNull();
  });
  it('opens the tuner for anyone in the ministry (ADR-033)', async () => {
    await renderApp(<HomeScreen />, { userId: MOCK_IDS.users.bruno });

    await fireEvent.press(await screen.findByRole('button', { name: 'Afinador' }));

    expect(router.push).toHaveBeenCalledWith('/tuner');
  });

  it('shows the event happening now, highlighted, before the upcoming ones', async () => {
    await renderApp(<HomeScreen />, { clock: () => new Date('2026-12-06T13:30:00.000Z') });

    const row = await screen.findByLabelText(/^Missa das 10h,.*6 de dezembro.*Em andamento$/);
    expect(row).toHaveStyle({ borderColor: themes.orange.light.primary });
    expect(screen.getByText('Em andamento')).toBeTruthy();
    expect(screen.getByText('Próximos eventos')).toBeTruthy();
  });
});
