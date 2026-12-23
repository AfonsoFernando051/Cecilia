import { ApiError } from '@missa/api-client';
import { ptBR } from '@missa/i18n';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useQueryClient } from '@tanstack/react-query';
import { renderApp } from '../../test/render-app';
import { PlansScreen } from './plans-screen';

/** O que a tela não pode oferecer sem decisão comercial (DEM-022). */
const SALES_WORDING = /R\$|preço|assin|compr|pagar|teste grátis|avaliação|premium|upgrade/i;

describe('PlansScreen (RF24, BR48)', () => {
  it('shows the plan of the account and everything it releases, with nothing to buy', async () => {
    const { container } = await renderApp(<PlansScreen />);

    const free = await screen.findByRole('region', { name: 'Gratuito' });
    expect(within(free).getByText('Seu plano')).toBeTruthy();
    for (const entitlement of Object.values(ptBR.entitlements)) {
      expect(within(free).getByText(entitlement)).toBeTruthy();
    }
    expect(screen.getAllByRole('region')).toHaveLength(1);
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.textContent).not.toMatch(SALES_WORDING);
  });

  it('says when the plan could not be read, keeps everything released and tries again', async () => {
    await renderApp(<PlansScreen />, {
      setup: async (mock) => mock.controls.set({ failNext: 'server' }),
    });

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Enquanto o plano não aparece, tudo continua liberado.',
    );
    expect(screen.queryByRole('region', { name: 'Gratuito' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('region', { name: 'Gratuito' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps showing the known plan when reading it again fails', async () => {
    const Reread = () => {
      const queryClient = useQueryClient();
      return <button onClick={() => void queryClient.invalidateQueries()}>Ler de novo</button>;
    };
    const { mock } = await renderApp(
      <>
        <PlansScreen />
        <Reread />
      </>,
    );
    await screen.findByRole('region', { name: 'Gratuito' });
    mock.client.plans.mine = () => Promise.reject(new ApiError('server'));

    await userEvent.setup().click(screen.getByRole('button', { name: 'Ler de novo' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Gratuito' })).toBeTruthy();
    expect(screen.queryByText(/Enquanto o plano não aparece/)).toBeNull();
  });
});
