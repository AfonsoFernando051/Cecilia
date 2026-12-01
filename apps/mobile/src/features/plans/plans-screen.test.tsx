import { screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { PlansScreen } from './plans-screen';

describe('PlansScreen', () => {
  it('lists plans, marks the current one and shows no price', async () => {
    await renderApp(<PlansScreen />);

    expect(await screen.findByText('Seu plano')).toBeTruthy();
    expect(screen.getByText('Premium (proposta)')).toBeTruthy();
    expect(screen.queryByText(/R\$/)).toBeNull();
    expect(screen.getByText(/ainda não foram definidos/)).toBeTruthy();
  });
});
