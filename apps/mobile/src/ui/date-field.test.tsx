import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../theme/theme';
import { DateField } from './date-field';

async function renderField(props: { value?: string; minDate?: string; error?: string } = {}) {
  const onChange = jest.fn();
  await render(
    <ThemeProvider>
      <DateField label="Data" value="" today="2026-11-30" onChange={onChange} {...props} />
    </ThemeProvider>,
  );
  return onChange;
}

const open = () => fireEvent.press(screen.getByRole('button', { name: /^Data:/ }));
const day = (name: string) => screen.getByRole('button', { name });

describe('DateField', () => {
  it('invites to choose when empty and opens on the month of today', async () => {
    await renderField();
    expect(screen.getByRole('button', { name: 'Data: Escolher data' })).toBeTruthy();

    await open();

    expect(screen.getByText('Novembro de 2026')).toBeTruthy();
    expect(day('30 de novembro de 2026')).toBeTruthy();
  });

  it('shows the chosen date and opens on its month, with it selected', async () => {
    await renderField({ value: '2026-12-13' });
    expect(screen.getByRole('button', { name: 'Data: 13/12/2026' })).toBeTruthy();

    await open();

    expect(screen.getByText('Dezembro de 2026')).toBeTruthy();
    expect(day('13 de dezembro de 2026')).toBeSelected();
    expect(day('14 de dezembro de 2026')).not.toBeSelected();
  });

  it('reports the day tapped and closes the calendar', async () => {
    const onChange = await renderField({ value: '2026-12-13' });
    await open();

    await fireEvent.press(day('20 de dezembro de 2026'));

    expect(onChange).toHaveBeenCalledWith('2026-12-20');
    expect(screen.queryByText('Dezembro de 2026')).toBeNull();
  });

  it('moves between months and years', async () => {
    const onChange = await renderField({ value: '2026-12-13' });
    await open();

    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByText('Janeiro de 2027')).toBeTruthy();
    await fireEvent.press(day('10 de janeiro de 2027'));

    expect(onChange).toHaveBeenCalledWith('2027-01-10');
  });

  it('does not offer days before the minimum, and opens on its month', async () => {
    const onChange = await renderField({ minDate: '2026-12-11' });
    await open();

    expect(screen.getByText('Dezembro de 2026')).toBeTruthy();
    expect(day('10 de dezembro de 2026')).toBeDisabled();
    expect(day('11 de dezembro de 2026')).toBeEnabled();
    await fireEvent.press(day('10 de dezembro de 2026'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the value when closed without choosing', async () => {
    const onChange = await renderField({ value: '2026-12-13' });
    await open();

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText('Dezembro de 2026')).toBeNull();
  });

  it('shows the field error', async () => {
    await renderField({ error: 'Informe a data.' });

    expect(screen.getByText('Informe a data.')).toBeTruthy();
  });
});
