import { screen } from '@testing-library/react-native';
import { renderApp } from '../test/render-app';
import { TabLabel } from './tab-label';

it('shrinks the name of the tab to fit instead of cutting it (DEM-176)', async () => {
  await renderApp(
    <TabLabel color="#123456" position="below-icon">
      Biblioteca
    </TabLabel>,
  );

  const label = screen.getByText('Biblioteca');
  expect(label.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
  expect(label).toHaveStyle({ color: '#123456' });
});
