import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { fridayMasses } from '../../test/friday-masses';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { acceptYouthMass } from '../../test/youth-mass-guest';
import { CalendarScreen } from './calendar-screen';

describe('CalendarScreen', () => {
  it('moves between months and shows the chosen day', async () => {
    await renderApp(<CalendarScreen />);
    expect(await screen.findByText('Novembro de 2026')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));

    await fireEvent.press(await screen.findByLabelText(/^6 de dezembro, Domingo de exemplo/));

    expect(screen.getByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(await screen.findByLabelText(/^Missa das 10h,/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento nesta data' }));
    expect(router.push).toHaveBeenCalledWith('/events/new?date=2026-12-06');
  });

  it('marks today and comes back to it from another month', async () => {
    await renderApp(<CalendarScreen />);
    expect(await screen.findByLabelText(/^30 de novembro,.*hoje$/)).toBeTruthy();
    // Já no mês de hoje, o atalho não leva a lugar nenhum.
    expect(screen.queryByRole('button', { name: 'Ir para hoje' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(await screen.findByText('Dezembro de 2026')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Ir para hoje' }));

    expect(await screen.findByText('Novembro de 2026')).toBeTruthy();
    expect(screen.getByLabelText(/^30 de novembro,.*hoje$/).props.accessibilityState).toMatchObject(
      {
        selected: true,
      },
    );
  });

  it('tells the event of the day that is happening now', async () => {
    await renderApp(<CalendarScreen />, { clock: () => new Date('2026-12-06T13:30:00.000Z') });
    expect(await screen.findByText('Dezembro de 2026')).toBeTruthy();

    await fireEvent.press(await screen.findByLabelText(/^6 de dezembro, Domingo de exemplo/));

    expect(await screen.findByLabelText(/^Missa das 10h,.*Em andamento$/)).toBeTruthy();
  });

  it('shows a retreat on each of its days, with the period', async () => {
    await renderApp(<CalendarScreen />, {
      setup: (mock) =>
        mock.client.events.create({
          ministryId: MOCK_IDS.ministries.parish,
          type: 'retreat',
          title: 'Retiro de exemplo',
          startsAt: '2026-12-11T22:00:00.000Z',
          endDate: '2026-12-13',
          endTime: null,
          timezone: 'America/Sao_Paulo',
          location: 'Casa de retiros (fictícia)',
        }),
    });
    await screen.findByText('Novembro de 2026');
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));

    await fireEvent.press(await screen.findByLabelText(/^12 de dezembro/));

    expect(
      await screen.findByLabelText(
        /^Retiro de exemplo, Sexta-feira, 11 de dezembro a domingo, 13 de dezembro/,
      ),
    ).toBeTruthy();
  });

  // No Android, semanas soltas numa grade com quebra se sobrepõem em 1 px e o leitor de tela
  // alterna entre elas. Cada semana precisa ser uma linha que exista na hierarquia nativa.
  it('keeps each week in its own native row, so the days are read in order', async () => {
    await renderApp(<CalendarScreen />);
    await screen.findByText('Novembro de 2026');

    const weeks = screen.getAllByTestId('calendar-week');

    const daysOf = (week: (typeof weeks)[number]) =>
      within(week)
        .getAllByRole('button')
        .map((cell) => Number(/^\d+/.exec(String(cell.props.accessibilityLabel))?.[0]));
    expect(weeks.map(daysOf)).toEqual([
      [1, 2, 3, 4, 5, 6, 7],
      [8, 9, 10, 11, 12, 13, 14],
      [15, 16, 17, 18, 19, 20, 21],
      [22, 23, 24, 25, 26, 27, 28],
      [29, 30],
    ]);
    // Sete colunas mesmo onde não há dia, para os dias não se alargarem nem saírem da coluna.
    expect(weeks.map((week) => week.children.length)).toEqual(Array(5).fill(7));
    expect(weeks.map((week) => week.props.collapsable)).toEqual(Array(5).fill(false));
  });

  it('foresees the dates of a repetition after the 90 days, without a page of their own', async () => {
    await renderApp(<CalendarScreen />, { setup: (mock) => fridayMasses(mock) });
    // 90 dias depois de 30/11/2026 é 28/02/2027: as sextas de março ainda não são eventos.
    for (const month of [
      'Dezembro de 2026',
      'Janeiro de 2027',
      'Fevereiro de 2027',
      'Março de 2027',
    ]) {
      await fireEvent.press(await screen.findByRole('button', { name: 'Próximo mês' }));
      await screen.findByText(month);
    }

    await fireEvent.press(await screen.findByLabelText(/^5 de março.*1 data prevista$/));

    expect(screen.getByText('Datas previstas')).toBeTruthy();
    expect(
      screen.getByLabelText('Missa de sexta, 17:00, Igreja matriz (fictícia), Prevista'),
    ).toBeTruthy();
    expect(screen.getByText('Nenhum evento nesta data.')).toBeTruthy();
  });

  it('shows the events the person plays as a guest, saying who invited (BR62)', async () => {
    await renderApp(<CalendarScreen />, { userId: MOCK_IDS.users.bruno, setup: acceptYouthMass });
    await screen.findByText('Novembro de 2026');
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));

    await fireEvent.press(await screen.findByLabelText(/^12 de dezembro.*1 evento/));

    expect(await screen.findByLabelText(/^Missa jovem,/)).toBeTruthy();
    expect(screen.getByText(/^A convite de/)).toBeTruthy();
  });
});
