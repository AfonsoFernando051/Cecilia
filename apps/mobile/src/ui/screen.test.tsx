import { themes } from '@missa/design-tokens';
import { screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';
import { renderApp } from '../test/render-app';
import { Screen } from './screen';

const hidden = { includeHiddenElements: true };

describe('Screen', () => {
  it('puts the eyebrow and the title over a staff of five gold lines', async () => {
    await renderApp(
      <Screen title="Eventos" eyebrow="Ministério de Música Exemplo">
        <Text>Conteúdo</Text>
      </Screen>,
    );

    expect(screen.getByRole('header', { name: 'Eventos' })).toBeTruthy();
    expect(screen.getByText('Ministério de Música Exemplo')).toBeTruthy();
    expect(screen.queryByTestId('staff')).toBeNull();
    const staff = screen.getByTestId('staff', hidden);
    const lines = within(staff).getAllByTestId('staff-line', hidden);
    expect(lines).toHaveLength(5);
    for (const line of lines) {
      expect(line).toHaveStyle({ height: 1, backgroundColor: themes.cecilia.light.gold });
    }
  });

  it('puts another header in place of the title, over the same staff', async () => {
    await renderApp(
      <Screen title="Perfil" eyebrow="Perfil" header={<Text>Ana Ribeiro</Text>}>
        <Text>Conteúdo</Text>
      </Screen>,
    );

    expect(screen.getByText('Ana Ribeiro')).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Perfil' })).toBeNull();
    expect(screen.getByText('Perfil')).toBeTruthy();
    expect(screen.getByTestId('staff', hidden)).toBeTruthy();
  });
});
