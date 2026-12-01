import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../theme/theme';
import { SelectField } from './select-field';

const options = [
  { value: 'mass', label: 'Missa' },
  { value: 'rehearsal', label: 'Ensaio' },
] as const;

describe('SelectField', () => {
  it('shows the selected option and changes it from a list', async () => {
    const onChange = jest.fn();
    await render(
      <ThemeProvider>
        <SelectField label="Tipo" value="mass" options={options} onChange={onChange} />
      </ThemeProvider>,
    );
    expect(screen.queryByText('Ensaio')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Tipo: Missa'));
    await fireEvent.press(screen.getByText('Ensaio'));

    expect(onChange).toHaveBeenCalledWith('rehearsal');
    expect(screen.queryByText('Ensaio')).toBeNull();
  });
});
