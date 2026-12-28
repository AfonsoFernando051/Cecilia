import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fridayMasses } from '../../test/friday-masses';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { RecurrenceChangeScreen } from './recurrence-change-screen';

const field = async (label: string) => (await screen.findByLabelText(label)) as HTMLInputElement;

describe('RecurrenceChangeScreen (BR43)', () => {
  it('opens the rule from the date of the occurrence and says the past does not change', async () => {
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    expect(await screen.findByRole('heading', { name: 'Mudar esta e as seguintes' })).toBeTruthy();
    expect(
      screen.getByText(/Vale a partir de 18 de dezembro\. As datas anteriores não mudam/),
    ).toBeTruthy();
    expect((await field('Título')).value).toBe('Missa de sexta');
    expect((await field('Horário')).value).toBe('17:00');
    const repeat = screen.getByLabelText('Repetir') as HTMLSelectElement;
    expect(repeat.value).toBe('weekly');
    expect(within(repeat).queryByRole('option', { name: 'Não se repete' })).toBeNull();
  });

  it('changes the time of this and the following dates and goes back to the date', async () => {
    const user = userEvent.setup();
    const { mock, occurrences } = await fridayMasses();
    const opened = occurrences[2];
    await renderApp(<RecurrenceChangeScreen eventId={opened?.id ?? ''} />, { mock });

    fireEvent.change(await field('Horário'), { target: { value: '19:00' } });
    await user.click(screen.getByRole('button', { name: 'Salvar a repetição' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/events/${opened?.id}`));
    expect((await mock.client.events.get(opened?.id ?? '')).startsAt).toBe(
      '2026-12-18T22:00:00.000Z',
    );
    expect((await mock.client.events.get(occurrences[1]?.id ?? '')).startsAt).toBe(
      '2026-12-11T20:00:00.000Z',
    );
  });

  it('says that the roster of the dates will answer again when the time changes (BR59)', async () => {
    const notice = /quem está na escala dessas datas vai precisar responder de novo/i;
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[2]?.id ?? ''} />, { mock });
    const time = await field('Horário');
    expect(screen.queryByText(notice)).toBeNull();

    fireEvent.change(time, { target: { value: '19:00' } });

    expect(screen.getByText(notice)).toBeTruthy();
  });

  it('goes to the agenda when the open date leaves the repetition', async () => {
    const user = userEvent.setup();
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    await user.selectOptions(await screen.findByLabelText('Repetir'), 'Personalizar…');
    const custom = within(screen.getByRole('group', { name: 'Personalizar…' }));
    await user.click(custom.getByRole('checkbox', { name: 'sexta-feira' }));
    await user.click(custom.getByRole('checkbox', { name: 'domingo' }));
    await user.click(screen.getByRole('button', { name: 'Salvar a repetição' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/events'));
    const [sundays] = await mock.client.recurrences.list(MOCK_IDS.ministries.parish);
    expect(sundays?.rule).toMatchObject({
      startsOn: '2026-12-18',
      pattern: { frequency: 'weekly', interval: 1, weekdays: [0] },
    });
  });

  it('tells why the server refused the change', async () => {
    const user = userEvent.setup();
    const { mock, recurrence, occurrences } = await fridayMasses();
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[2]?.id ?? ''} />, { mock });
    await field('Título');
    await mock.client.recurrences.end(recurrence.id, '2027-01-01', recurrence.version);

    await user.click(screen.getByRole('button', { name: 'Salvar a repetição' }));

    expect(
      await screen.findByText('Esta repetição já foi encerrada ou mudada. Recarregue a tela.'),
    ).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('refuses who does not manage events', async () => {
    const { mock, occurrences } = await fridayMasses();
    await mock.controls.signInAs(MOCK_IDS.users.bruno);
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[0]?.id ?? ''} />, { mock });

    expect(await screen.findByText(/Sem permissão/)).toBeTruthy();
  });
});
