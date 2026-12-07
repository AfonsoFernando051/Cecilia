import { nativeTheme } from '@missa/design-tokens';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../theme/theme';
import { SwitchRow } from './switch-row';

describe('SwitchRow', () => {
  it('takes the switch colors from the chosen palette instead of the system ones', async () => {
    const store = { read: async () => ({ palette: 'orange' as const }), write: async () => {} };

    await render(
      <ThemeProvider store={store}>
        <SwitchRow label="Mostrar acordes" value onChange={() => {}} />
      </ThemeProvider>,
    );

    const { colors } = nativeTheme('light', 'orange');
    expect(screen.getByLabelText('Mostrar acordes').props).toMatchObject({
      onTintColor: colors.primary,
      tintColor: colors.input,
      thumbTintColor: colors.primaryForeground,
    });
  });

  it('keeps the thumb visible on the track when switched off', async () => {
    await render(
      <ThemeProvider>
        <SwitchRow label="Mostrar acordes" value={false} onChange={() => {}} />
      </ThemeProvider>,
    );

    expect(screen.getByLabelText('Mostrar acordes').props.thumbTintColor).toBe(
      nativeTheme('light').colors.card,
    );
  });
});
