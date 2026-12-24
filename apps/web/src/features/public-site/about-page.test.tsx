import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AboutPage } from './about-page';

describe('AboutPage (public presentation)', () => {
  it('says what the app is and leads to a new account or to the sign-in', () => {
    render(<AboutPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'O repertório da missa, no tom certo' }),
    ).toBeTruthy();
    const [create] = screen.getAllByRole('link', { name: 'Criar conta' });
    expect(create?.getAttribute('href')).toBe('/sign-up');
    expect(screen.getByRole('link', { name: 'Já tenho conta' }).getAttribute('href')).toBe(
      '/sign-in',
    );
  });

  it('shows what the app does, each feature under its own heading', () => {
    render(<AboutPage />);

    const features = screen.getByRole('region', { name: 'O que o Cecília faz' });
    expect(within(features).getAllByRole('heading', { level: 3 })).toHaveLength(6);
    expect(
      within(features).getByRole('heading', { name: 'O repertório de cada celebração' }),
    ).toBeTruthy();
  });

  it('answers about the price without promising it for ever, and tells an account is needed (RF05)', () => {
    render(<AboutPage />);

    const text = screen.getByRole('region', { name: 'Perguntas frequentes' }).textContent ?? '';
    expect(text).toMatch(/Hoje.*não há cobrança/);
    expect(text).not.toMatch(/para sempre/);
    expect(text).toMatch(/Preciso de uma conta\?Sim/);
  });

  it('offers the legal pages', () => {
    render(<AboutPage />);

    expect(screen.getByRole('link', { name: 'Privacidade' })).toBeTruthy();
  });
});
