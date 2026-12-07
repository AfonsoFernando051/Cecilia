import { spacing } from '@missa/design-tokens';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { ThemeProvider } from '../theme/theme';
import { OptionSheet } from './option-sheet';

const SYSTEM_BUTTONS_HEIGHT = 48;

describe('OptionSheet', () => {
  it('keeps the close button above the system navigation buttons', async () => {
    await render(
      <SafeAreaInsetsContext.Provider
        value={{ top: 0, left: 0, right: 0, bottom: SYSTEM_BUTTONS_HEIGHT }}
      >
        <ThemeProvider>
          <OptionSheet
            title="Cores"
            visible
            value="a"
            options={[{ value: 'a', label: 'A' }]}
            onSelect={() => {}}
            onClose={() => {}}
          />
        </ThemeProvider>
      </SafeAreaInsetsContext.Provider>,
    );

    expect(screen.getByTestId('option-sheet')).toHaveStyle({
      paddingBottom: spacing[4] + SYSTEM_BUTTONS_HEIGHT,
    });
  });
});
