import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { PlansScreen } from './plans-screen';

describe('PlansScreen', () => {
  it('lists the plans, marks the current one and shows no price', async () => {
    const { container } = await renderApp(<PlansScreen />);

    const free = await screen.findByRole('region', { name: 'Gratuito' });
    expect(await within(free).findByText('Seu plano')).toBeTruthy();
    expect(within(free).getByText('Acesso offline ao repertório baixado')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Premium (proposta)' })).toBeTruthy();
    expect(container.textContent).not.toMatch(/R\$/);
    expect(screen.getByText(/ainda não foram definidos/)).toBeTruthy();
  });
});
