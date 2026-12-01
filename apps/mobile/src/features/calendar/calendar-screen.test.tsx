import { fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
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
});
