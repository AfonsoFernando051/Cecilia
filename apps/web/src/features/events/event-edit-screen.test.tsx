import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { signedInMock, weekendMass } from '../../test/weekend-mass';
import { EventEditScreen } from './event-edit-screen';

const { events, users } = MOCK_IDS;
const field = async (label: string) => (await screen.findByLabelText(label)) as HTMLInputElement;

describe('EventEditScreen', () => {
  it('opens the event in its local date and time, without offering a type change', async () => {
    await renderApp(<EventEditScreen eventId={events.sundayMass} />);

    expect((await field('Título')).value).toBe('Missa das 10h');
    expect((await field('Data')).value).toBe('2026-12-06');
    expect((await field('Horário')).value).toBe('10:00');
    expect(screen.queryByLabelText('Tipo de evento')).toBeNull();
    expect(screen.getByText(/O tipo não muda depois de criado/)).toBeTruthy();
  });

  it('saves the changes and goes back to the event', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventEditScreen eventId={events.sundayMass} />);

    fireEvent.change(await field('Horário'), { target: { value: '11:30' } });
    await user.clear(await field('Local'));
    await user.type(await field('Local'), 'Capela');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/events/${events.sundayMass}`),
    );
    expect(await mock.client.events.get(events.sundayMass)).toMatchObject({
      startsAt: '2026-12-06T14:30:00.000Z',
      location: 'Capela',
    });
  });

  it('says that the roster will answer again before the date changes (BR59)', async () => {
    const notice = /Quem está na escala vai precisar responder de novo/;
    await renderApp(<EventEditScreen eventId={events.sundayMass} />);
    const time = await field('Horário');
    expect(screen.queryByText(notice)).toBeNull();

    fireEvent.change(time, { target: { value: '11:30' } });
    expect(await screen.findByText(notice)).toBeTruthy();

    fireEvent.change(time, { target: { value: '10:00' } });
    await waitFor(() => expect(screen.queryByText(notice)).toBeNull());
  });

  it('does not speak of a roster that nobody is on', async () => {
    await renderApp(<EventEditScreen eventId={events.nextSundayMass} />);

    fireEvent.change(await field('Horário'), { target: { value: '11:30' } });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.queryByText(/Quem está na escala/)).toBeNull();
  });

  it('shows field errors without saving', async () => {
    const user = userEvent.setup();
    await renderApp(<EventEditScreen eventId={events.sundayMass} />);

    await user.clear(await field('Título'));
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(screen.getByText('Informe o título.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('warns about a change made elsewhere and reloads on request', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventEditScreen eventId={events.sundayMass} />);
    await user.type(await field('Título'), ' (minha)');
    await mock.client.events.update(
      events.sundayMass,
      {
        title: 'Alterada em outro lugar',
        startsAt: '2026-12-06T13:00:00.000Z',
        endDate: null,
        endTime: null,
        timezone: 'America/Sao_Paulo',
        location: 'Capela',
      },
      1,
    );

    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText('Os dados mudaram')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Recarregar dados' }));

    await waitFor(async () =>
      expect((await field('Título')).value).toBe('Alterada em outro lugar'),
    );
    expect(screen.queryByText('Os dados mudaram')).toBeNull();
  });

  it('says what is shared with the other dates and what is only of this one (BR39)', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    const { unmount } = await renderApp(<EventEditScreen eventId={saturday.id} />, { mock });

    expect(
      await screen.findByText(
        'Este evento tem outras datas. O título vale para todas; data, horário, fuso e local, só para esta.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar outra data' })).toBeNull();
    unmount();

    await renderApp(<EventEditScreen eventId={events.sundayMass} />);
    await field('Título');
    expect(screen.queryByText(/Este evento tem outras datas/)).toBeNull();
  });

  it('tells that the event already has a date at the new time (BR39)', async () => {
    const user = userEvent.setup();
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await renderApp(<EventEditScreen eventId={saturday.id} />, { mock });
    fireEvent.change(await field('Data'), { target: { value: '2026-12-20' } });
    fireEvent.change(await field('Horário'), { target: { value: '10:00' } });

    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('O evento já tem uma data neste dia e horário.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('explains that a cancelled event cannot be edited', async () => {
    await renderApp(<EventEditScreen eventId={events.cancelledMass} />);

    expect(await screen.findByText('Evento cancelado')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).toBeNull();
  });

  it('explains the lack of permission', async () => {
    await renderApp(<EventEditScreen eventId={events.sundayMass} />, { userId: users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('offers a retry when the event cannot be loaded', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventEditScreen eventId={events.sundayMass} />, {
      setup: async (server) => server.controls.set({ offline: true }),
    });
    expect(await screen.findByText('Sem conexão')).toBeTruthy();

    mock.controls.set({ offline: false });
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect((await field('Título')).value).toBe('Missa das 10h');
  });
});
