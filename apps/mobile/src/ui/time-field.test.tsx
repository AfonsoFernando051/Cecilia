import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../theme/theme';
import { TimeField } from './time-field';

async function renderField(value: string) {
  const onChange = jest.fn();
  await render(
    <ThemeProvider>
      <TimeField label="Horário" value={value} onChange={onChange} />
    </ThemeProvider>,
  );
  await fireEvent.press(screen.getByRole('button', { name: `Horário: ${value || 'Escolher'}` }));
  return onChange;
}

const option = (name: string) => screen.getByRole('radio', { name });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('TimeField', () => {
  it('opens with the current hour and minute marked', async () => {
    await renderField('10:00');

    expect(option('10 horas')).toBeChecked();
    expect(option('00 minutos')).toBeChecked();
    expect(option('11 horas')).not.toBeChecked();
  });

  it('opens at noon when no time was chosen yet', async () => {
    await renderField('');

    expect(option('12 horas')).toBeChecked();
    expect(option('00 minutos')).toBeChecked();
    expect(screen.getByRole('button', { name: 'Usar 12:00' })).toBeTruthy();
  });

  it('reports the hour and minute only when confirmed', async () => {
    const onChange = await renderField('10:00');

    await fireEvent.press(option('19 horas'));
    await fireEvent.press(option('30 minutos'));
    expect(onChange).not.toHaveBeenCalled();
    await press('Usar 19:30');

    expect(onChange).toHaveBeenCalledWith('19:30');
    expect(screen.queryByRole('radio', { name: '19 horas' })).toBeNull();
  });

  it('keeps the value when closed without confirming', async () => {
    const onChange = await renderField('10:00');
    await fireEvent.press(option('19 horas'));

    await press('Fechar');

    expect(onChange).not.toHaveBeenCalled();
    await press('Horário: 10:00');
    expect(option('10 horas')).toBeChecked();
  });

  it('offers steps of five minutes, plus the minute an event already has', async () => {
    await renderField('19:47');

    expect(option('45 minutos')).toBeTruthy();
    expect(option('47 minutos')).toBeChecked();
    expect(screen.queryByRole('radio', { name: '46 minutos' })).toBeNull();
  });
});
