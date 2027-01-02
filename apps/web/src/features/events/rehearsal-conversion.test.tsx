import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { CreateEventInput } from '@missa/api-client';
import type { SetlistDraft } from '@missa/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp, TEST_NOW } from '../../test/render-app';
import { EventFormScreen } from './event-form-screen';
import { EventScreen } from './event-screen';
import { ConvertRehearsalScreen } from './rehearsal-conversion-screen';

const { ministries, users, events } = MOCK_IDS;

/** Um ensaio com as músicas da missa de domingo da demonstração, no 2º domingo do Advento. */
async function rehearsalWith(
  momentsType: SetlistDraft['momentsType'],
  more: Partial<CreateEventInput> = {},
) {
  const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
  await mock.controls.signInAs(users.ana);
  const event = await mock.client.events.create({
    ministryId: ministries.parish,
    type: 'rehearsal',
    title: 'Ensaio de exemplo',
    startsAt: '2026-12-06T22:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Salão (fictício)',
    ...more,
  });
  const [song] = (await mock.client.setlists.get(events.sundayMass)).draft.items;
  if (!song) throw new Error('A missa da demonstração deveria ter músicas.');
  const named = momentsType === 'mass' ? { moment: 'gloria' as const } : { moment: null };
  const moments = momentsType === 'mass' ? ['gloria', 'final'] : ['Chegada'];
  await mock.client.setlists.saveDraft(
    event.id,
    momentsType ? { momentsType, moments, items: [{ ...song, ...named }] } : { items: [] },
    1,
  );
  return { mock, event };
}

const field = (label: string) => screen.findByLabelText<HTMLInputElement>(label);
const setField = async (label: string, value: string) =>
  fireEvent.change(await field(label), { target: { value } });

describe('the actions of a rehearsal with moments (BR77)', () => {
  const openActions = async (mock: MockApiClient, eventId: string) => {
    const user = userEvent.setup();
    await renderApp(<EventScreen eventId={eventId} />, { mock });
    await screen.findByRole('button', { name: 'Salvar rascunho' });
    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    return user;
  };

  it('lead to transforming it and to creating the event from it', async () => {
    const { mock, event } = await rehearsalWith('mass');
    const user = await openActions(mock, event.id);

    await user.click(await screen.findByRole('button', { name: 'Transformar em missa' }));
    expect(router.push).toHaveBeenLastCalledWith(`/events/${event.id}/conversion`);

    await user.click(screen.getByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Criar missa a partir deste ensaio' }));
    expect(router.push).toHaveBeenLastCalledWith(`/events/new?rehearsal=${event.id}`);
  });

  it('are not shown in a free list', async () => {
    const { mock, event } = await rehearsalWith(null);
    await openActions(mock, event.id);

    expect(screen.getByRole('button', { name: 'Duplicar evento' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Transformar em|a partir deste ensaio/ }),
    ).toBeNull();
  });
});

describe('ConvertRehearsalScreen', () => {
  it('warns, points out the Gloria that stays and turns the rehearsal into the mass', async () => {
    const user = userEvent.setup();
    const { mock, event } = await rehearsalWith('mass');
    await renderApp(<ConvertRehearsalScreen eventId={event.id} />, { mock });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Transformar em missa' }),
    ).toBeTruthy();
    expect(screen.getByText(/Não dá para desfazer/)).toBeTruthy();
    expect((await field('Data')).value).toBe('2026-12-06');
    // Um domingo do Advento, sem Glória, e o Natal, com ele.
    expect(await screen.findByText(/não tem Glória/)).toBeTruthy();
    await setField('Data', '2026-12-25');
    await waitFor(() => expect(screen.queryByText(/não tem Glória/)).toBeNull());
    await setField('Título', 'Missa de exemplo');
    await user.click(screen.getByRole('button', { name: 'Transformar em missa' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/events/${event.id}`));
    expect(await mock.client.events.get(event.id)).toMatchObject({
      type: 'mass',
      title: 'Missa de exemplo',
    });
    expect((await mock.client.setlists.get(event.id)).draft.items[0]?.moment).toBe('gloria');
  });

  it('asks for the end of a retreat', async () => {
    const user = userEvent.setup();
    const { mock, event } = await rehearsalWith('retreat');
    await renderApp(<ConvertRehearsalScreen eventId={event.id} />, { mock });

    await user.click(await screen.findByRole('button', { name: 'Transformar em retiro' }));
    expect(await screen.findByText('Informe a data de término.')).toBeTruthy();
    await setField('Data de término', '2027-01-10');
    await setField('Horário de término', '12:00');
    await user.click(screen.getByRole('button', { name: 'Transformar em retiro' }));

    await waitFor(async () =>
      expect(await mock.client.events.get(event.id)).toMatchObject({
        type: 'retreat',
        endDate: '2027-01-10',
      }),
    );
  });

  it('says why it cannot and offers to create the event instead', async () => {
    const { mock, event } = await rehearsalWith('wedding', {
      otherDates: [{ startsAt: '2027-01-15T22:00:00.000Z', endDate: null, endTime: null }],
    });
    await renderApp(<ConvertRehearsalScreen eventId={event.id} />, { mock });

    expect(await screen.findByText(/mais de uma data/)).toBeTruthy();
    const create = screen.getByRole('link', { name: 'Criar casamento a partir deste ensaio' });
    expect(create.getAttribute('href')).toBe(`/events/new?rehearsal=${event.id}`);
    expect(screen.queryByLabelText('Título')).toBeNull();
  });
});

describe('creating the event from the rehearsal', () => {
  it('opens the form of the mass, for another day, and leaves the rehearsal as it is', async () => {
    const user = userEvent.setup();
    const { mock, event } = await rehearsalWith('mass', { startsAt: '2026-11-20T22:00:00.000Z' });
    await renderApp(<EventFormScreen rehearsalId={event.id} />, { mock });

    expect(await screen.findByText('A partir do ensaio: Ensaio de exemplo')).toBeTruthy();
    expect((await field('Tipo de evento')).value).toBe('mass');
    expect((await field('Data')).value).toBe('');
    await setField('Data', '2026-12-06');
    expect(await screen.findByText(/não tem Glória/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(ministries.parish)).find(
      ({ startsAt }) => startsAt === '2026-12-06T22:00:00.000Z',
    );
    expect(created?.type).toBe('mass');
    expect(router.push).toHaveBeenLastCalledWith(`/events/${created?.id}?from=${event.id}`);
    expect(await mock.client.events.get(event.id)).toEqual(event);
  });
});
