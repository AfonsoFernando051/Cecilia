import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { fridayMasses } from '../../test/friday-masses';
import { pickTime } from '../../test/pickers';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { RecurrenceChangeScreen } from './recurrence-change-screen';

describe('RecurrenceChangeScreen (BR43)', () => {
  it('opens the rule from the date of the occurrence and says the past does not change', async () => {
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    expect(
      await screen.findByText(/Vale a partir de 18 de dezembro\. As datas anteriores/),
    ).toBeTruthy();
    expect(screen.getByLabelText('Título').props.value).toBe('Missa de sexta');
    expect(screen.getByLabelText('Repetir: Toda semana na sexta-feira')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Repetir:/));
    expect(screen.queryByRole('radio', { name: 'Não se repete' })).toBeNull();
  });

  it('changes the time of this and the following dates and goes back to the date', async () => {
    const { mock, occurrences } = await fridayMasses();
    const opened = occurrences[2];
    await renderApp(<RecurrenceChangeScreen eventId={opened?.id ?? ''} />, { mock });

    await pickTime('Horário', '19:00');
    await fireEvent.press(await screen.findByRole('button', { name: 'Salvar a repetição' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/events/${opened?.id}`));
    expect((await mock.client.events.get(opened?.id ?? '')).startsAt).toBe(
      '2026-12-18T22:00:00.000Z',
    );
  });

  it('says that the roster of the dates will answer again when the time changes (BR59)', async () => {
    const notice = /quem está na escala dessas datas vai precisar responder de novo/;
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[2]?.id ?? ''} />, { mock });
    await screen.findByLabelText('Título');
    expect(screen.queryByText(notice)).toBeNull();

    await pickTime('Horário', '19:00');

    expect(screen.getByText(notice)).toBeTruthy();
  });

  it('goes to the agenda when the open date leaves the repetition', async () => {
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    await fireEvent.press(await screen.findByLabelText(/^Repetir:/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Personalizar…' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'sexta-feira' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'domingo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar a repetição' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/events'));
    const [sundays] = await mock.client.recurrences.list(MOCK_IDS.ministries.parish);
    expect(sundays?.rule.pattern).toEqual({ frequency: 'weekly', interval: 1, weekdays: [0] });
  });

  it('refuses who does not manage events', async () => {
    const { mock, occurrences } = await fridayMasses();
    await mock.controls.signInAs(MOCK_IDS.users.bruno);
    await renderApp(<RecurrenceChangeScreen eventId={occurrences[0]?.id ?? ''} />, { mock });

    expect(await screen.findByText(/Sem permissão/)).toBeTruthy();
  });
});
