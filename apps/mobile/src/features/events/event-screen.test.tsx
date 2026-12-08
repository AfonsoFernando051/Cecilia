import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { scrollingContent } from '../../test/scrolling-content';
import { EventScreen } from './event-screen';

const { events, users } = MOCK_IDS;
const sunday = (userId: string = users.ana) =>
  renderApp(<EventScreen eventId={events.sundayMass} />, { userId });

describe('EventScreen', () => {
  it('shows the details and the liturgical day', async () => {
    await sunday();

    expect(await screen.findByText('Missa das 10h')).toBeTruthy();
    expect(screen.getByText(/Domingo, 6 de dezembro/)).toBeTruthy();
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
  });

  it('shows the year of an event from another year', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />, {
      clock: () => new Date('2027-03-01T12:00:00.000Z'),
    });

    expect(await screen.findByText(/^Domingo, 6 de dezembro de 2026,/)).toBeTruthy();
  });

  it('opens the musician mode when there is a publication', async () => {
    await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir modo músico' }));

    expect(router.push).toHaveBeenCalledWith(`/play/${events.sundayMass}`);
  });

  it('confirms a publication where it stays in sight, outside the scrolling content', async () => {
    await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Publicar repertório' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar (simulado)' }));

    expect(await screen.findByText('Repertório publicado (simulado).')).toBeTruthy();
    expect(scrollingContent()).not.toContain('Repertório publicado (simulado).');
  });

  it('does not offer musician mode or download before publication', async () => {
    await renderApp(<EventScreen eventId={events.nextSundayMass} />);
    await screen.findByText('Caminho de Vigília');

    expect(screen.queryByRole('button', { name: 'Abrir modo músico' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Baixar repertório/ })).toBeNull();
  });

  it('downloads the publication (simulated)', async () => {
    await sunday();

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }),
    );

    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover download' })).toBeTruthy();
  });

  it('cancels the event after confirmation', async () => {
    const { mock } = await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar evento' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar cancelamento' }));

    expect(await screen.findByText('Cancelado')).toBeTruthy();
    await waitFor(async () =>
      expect((await mock.client.events.get(events.sundayMass)).status).toBe('cancelled'),
    );
  });

  it('hides cancellation from musicians', async () => {
    await sunday(users.bruno);
    await screen.findByText('Missa das 10h');

    expect(screen.queryByRole('button', { name: 'Cancelar evento' })).toBeNull();
  });

  it('refuses events of another ministry', async () => {
    await renderApp(<EventScreen eventId={events.youthMass} />, { userId: users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('opens editing for who can manage a scheduled event', async () => {
    await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Editar evento' }));

    expect(router.push).toHaveBeenCalledWith(`/events/${events.sundayMass}/edit`);
  });

  it('does not offer editing to musicians', async () => {
    await sunday(users.bruno);
    await screen.findByText('Missa das 10h');

    expect(screen.queryByRole('button', { name: 'Editar evento' })).toBeNull();
  });

  it('does not offer editing a cancelled event', async () => {
    await renderApp(<EventScreen eventId={events.cancelledMass} />);
    await screen.findByText('Cancelado');

    expect(screen.queryByRole('button', { name: 'Editar evento' })).toBeNull();
  });
});
