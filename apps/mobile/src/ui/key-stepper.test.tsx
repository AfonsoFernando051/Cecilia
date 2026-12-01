import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../theme/theme';
import { KeyStepper } from './key-stepper';

const renderStepper = async (value: string, originalKey = 'G') => {
  const onChange = jest.fn();
  await render(
    <ThemeProvider>
      <KeyStepper label="Tom" value={value} originalKey={originalKey} onChange={onChange} />
    </ThemeProvider>,
  );
  return onChange;
};

describe('KeyStepper', () => {
  it('steps one semitone', async () => {
    const onChange = await renderStepper('G');

    await fireEvent.press(screen.getByLabelText('Subir meio tom'));
    await fireEvent.press(screen.getByLabelText('Baixar meio tom'));

    expect(onChange.mock.calls).toEqual([['Ab'], ['F#']]);
  });

  it('lets the user choose any key of the same mode', async () => {
    const onChange = await renderStepper('Am', 'Am');

    await fireEvent.press(screen.getByLabelText('Tom: Am. Escolher outro tom'));
    expect(screen.queryByText('G')).toBeNull();
    await fireEvent.press(screen.getByText('C#m'));

    expect(onChange).toHaveBeenCalledWith('C#m');
  });

  it('announces a key that differs from the original', async () => {
    await renderStepper('A', 'G');

    expect(screen.getByLabelText('Tom: A, original G. Escolher outro tom')).toBeTruthy();
  });
});
