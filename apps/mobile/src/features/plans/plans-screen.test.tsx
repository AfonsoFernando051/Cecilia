import { ApiError } from '@missa/api-client';
import { ptBR } from '@missa/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Text } from 'react-native';
import { renderApp } from '../../test/render-app';
import { PlansScreen } from './plans-screen';

/** O que a tela não pode oferecer sem decisão comercial (DEM-022). */
const SALES_WORDING = /R\$|preço|assin|compr|pagar|teste grátis|avaliação|premium|upgrade/i;

describe('PlansScreen (RF24, BR48)', () => {
  it('shows the plan of the account and everything it releases, with nothing to buy', async () => {
    await renderApp(<PlansScreen />);

    expect(await screen.findByRole('header', { name: 'Gratuito' })).toBeTruthy();
    expect(screen.getByText('Seu plano')).toBeTruthy();
    for (const entitlement of Object.values(ptBR.entitlements)) {
      expect(screen.getByText(`• ${entitlement}`)).toBeTruthy();
    }
    expect(screen.queryByText(SALES_WORDING)).toBeNull();
    // A única ação é voltar.
    expect(screen.getAllByRole('button').map((button) => button.props.accessibilityLabel)).toEqual([
      'Voltar',
    ]);
  });

  it('says when the plan could not be read, keeps everything released and tries again', async () => {
    await renderApp(<PlansScreen />, {
      setup: async (mock) => mock.controls.set({ failNext: 'server' }),
    });

    expect(await screen.findByText('Algo deu errado')).toBeTruthy();
    expect(screen.getByText('Enquanto o plano não aparece, tudo continua liberado.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('header', { name: 'Gratuito' })).toBeTruthy();
    expect(screen.queryByText('Algo deu errado')).toBeNull();
  });

  it('keeps showing the known plan when reading it again fails', async () => {
    const Reread = () => {
      const queryClient = useQueryClient();
      return <Text onPress={() => void queryClient.invalidateQueries()}>Ler de novo</Text>;
    };
    const { mock } = await renderApp(
      <>
        <PlansScreen />
        <Reread />
      </>,
    );
    await screen.findByRole('header', { name: 'Gratuito' });
    mock.client.plans.mine = () => Promise.reject(new ApiError('server'));

    await fireEvent.press(screen.getByText('Ler de novo'));

    expect(await screen.findByText('Algo deu errado')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Gratuito' })).toBeTruthy();
    expect(screen.queryByText(/Enquanto o plano não aparece/)).toBeNull();
  });
});
