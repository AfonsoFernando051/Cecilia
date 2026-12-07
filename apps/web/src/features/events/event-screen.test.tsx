import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { EventScreen } from './event-screen';

const { events, users } = MOCK_IDS;

describe('EventScreen', () => {
  it('shows the event details and its liturgical day', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeTruthy();
    expect(screen.getByText('Domingo, 6 de dezembro')).toBeTruthy();
    expect(screen.getByText(/Igreja matriz/)).toBeTruthy();
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(await screen.findByRole('list', { name: 'Repertório' })).toBeTruthy();
  });

  it('shows the year of an event from another year', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />, {
      clock: () => new Date('2027-03-01T12:00:00.000Z'),
    });

    expect(await screen.findByText('Domingo, 6 de dezembro de 2026')).toBeTruthy();
  });

  it('links to musician mode only when there is a publication', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);
    const link = await screen.findByRole('link', { name: 'Abrir modo músico' });
    expect(link.getAttribute('href')).toBe(`/play/${events.sundayMass}`);
  });

  it('does not offer musician mode before publication', async () => {
    await renderApp(<EventScreen eventId={events.nextSundayMass} />);
    await screen.findByLabelText('Tom de Caminho de Vigília');

    expect(screen.queryByRole('link', { name: 'Abrir modo músico' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Baixar repertório/ })).toBeNull();
  });

  it('downloads the published revision (simulated) and shows its status', async () => {
    const user = userEvent.setup();
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    await user.click(await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }));

    expect(
      await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover download' })).toBeTruthy();
  });

  it('cancels the event after confirmation', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventScreen eventId={events.sundayMass} />);

    await user.click(await screen.findByRole('button', { name: 'Cancelar evento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cancelar evento' });
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }));

    expect(await screen.findByText('Cancelado')).toBeTruthy();
    await waitFor(async () =>
      expect((await mock.client.events.get(events.sundayMass)).status).toBe('cancelled'),
    );
    expect(screen.queryByRole('button', { name: 'Cancelar evento' })).toBeNull();
  });

  it('hides cancellation from members without permission', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />, { userId: users.bruno });

    await screen.findByRole('heading', { level: 1, name: 'Missa das 10h' });
    expect(screen.queryByRole('button', { name: 'Cancelar evento' })).toBeNull();
  });

  it('refuses events of another ministry', async () => {
    await renderApp(<EventScreen eventId={events.youthMass} />, { userId: users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('shows the ministry that owns the event, not the selected one', async () => {
    await renderApp(<EventScreen eventId={events.youthMass} />);

    await screen.findByRole('heading', { level: 1, name: 'Missa jovem' });
    expect(await screen.findByText('Coral Jovem Exemplo')).toBeTruthy();
  });

  it('offers editing to who can manage a scheduled event', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    const link = await screen.findByRole('link', { name: 'Editar evento' });
    expect(link.getAttribute('href')).toBe(`/events/${events.sundayMass}/edit`);
  });

  it('does not offer editing without permission or after cancellation', async () => {
    const { unmount } = await renderApp(<EventScreen eventId={events.sundayMass} />, {
      userId: users.bruno,
    });
    await screen.findByRole('list', { name: 'Repertório' });
    expect(screen.queryByRole('link', { name: 'Editar evento' })).toBeNull();
    unmount();

    await renderApp(<EventScreen eventId={events.cancelledMass} />);
    await screen.findByText('Cancelado');
    expect(screen.queryByRole('link', { name: 'Editar evento' })).toBeNull();
  });
});
